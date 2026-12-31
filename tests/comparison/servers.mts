/** The servers that are compared: how each one starts, and where its web client has what is clicked. */
import { execFileSync, spawnSync } from 'node:child_process';
import { expect, type Locator, type Page } from '@playwright/test';

export interface Film {
    Id: string;
    ServerId: string;
    Path: string;
    RunTimeTicks: number;
    MediaStreams?: unknown[];
}

interface Options {
    name: string;
    image: string;
    port: number;
    /** The folder of the films. */
    media: string;
    /** The graphics card. */
    device?: string;
}

const USER = 'bench';
const PASSWORD = 'bench-password';
const CLIENT =
    'Client="Comparison", Device="Bench", DeviceId="comparison-bench", Version="1"';

const docker = (...args: string[]) =>
    execFileSync('docker', args, { encoding: 'utf8', stdio: 'pipe' }).trim();

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

async function until<T>(
    what: string,
    seconds: number,
    check: () => Promise<T | false | null>
): Promise<T> {
    const end = Date.now() + seconds * 1000;
    let cause: unknown;
    while (true) {
        const answer = await check().catch((error: unknown) => {
            cause = error;
            return null;
        });
        if (answer) return answer;
        if (Date.now() > end) {
            throw new Error(
                `${what}: ${seconds} s passed${cause ? `, last answer: ${cause}` : ''}`
            );
        }
        await sleep(250);
    }
}

export abstract class Server {
    readonly name: string;
    readonly image: string;
    readonly hardware?: string;
    items: Film[] = [];
    protected readonly port: number;
    protected readonly media: string;
    protected readonly device?: string;
    protected readonly container: string;
    protected readonly url: string;
    private token: string | null;
    private userId = '';

    constructor({ name, image, port, media, device }: Options) {
        this.name = name;
        this.image = image;
        this.port = port;
        this.media = media;
        this.device = device;
        this.container = `comparison-${name}`;
        this.url = `http://127.0.0.1:${port}`;
        this.token = null;
    }

    /** What the server is, as its owner reads it. */
    async version() {
        const { ProductName, Version } = await this.call<{
            ProductName: string;
            Version: string;
        }>('GET', '/System/Info/Public');
        return `${ProductName} ${Version}`;
    }

    protected async call<T>(
        method: string,
        path: string,
        body?: unknown
    ): Promise<T> {
        const answer = await fetch(this.url + path, {
            method,
            headers: {
                'Content-Type': 'application/json',
                Authorization: `MediaBrowser ${CLIENT}${this.token ? `, Token="${this.token}"` : ''}`
            },
            body: body === undefined ? undefined : JSON.stringify(body)
        });
        if (!answer.ok) {
            throw new Error(
                `${this.name}: ${method} ${path}: ${answer.status}`
            );
        }
        const text = await answer.text();
        return (text ? JSON.parse(text) : null) as T;
    }

    /** From nothing to a server that answers. Seconds. */
    async start() {
        this.remove();
        const args = ['run', '-d', '--name', this.container];
        args.push('-p', `127.0.0.1:${this.port}:8096`);
        args.push('-v', `${this.media}:/media:ro`);
        if (this.device) {
            const group = execFileSync('stat', ['-c', '%g', this.device], {
                encoding: 'utf8'
            }).trim();
            args.push('--device', this.device, '--group-add', group);
        }
        const begin = Date.now();
        docker(...args, this.image);
        await until(`${this.name} starts`, 180, async () => {
            const answer = await fetch(`${this.url}/Startup/User`);
            return answer.ok;
        });
        return (Date.now() - begin) / 1000;
    }

    /** The account and the library, as the setup of the server makes them. Seconds until everything is read. */
    async setUp(count: number) {
        await this.call('GET', '/Startup/User');
        await this.call('POST', '/Startup/User', {
            Name: USER,
            Password: PASSWORD
        });
        await this.call('POST', '/Startup/Complete');
        const { AccessToken, User } = await this.call<{
            AccessToken: string;
            User: { Id: string };
        }>('POST', '/Users/AuthenticateByName', {
            Username: USER,
            Pw: PASSWORD
        });
        this.token = AccessToken;
        this.userId = User.Id;
        await this.configure();
        const begin = Date.now();
        await this.call(
            'POST',
            '/Library/VirtualFolders?name=Films&collectionType=movies&paths=%2Fmedia&refreshLibrary=false'
        );
        await this.call('POST', '/Library/Refresh');
        this.items = await until(
            `${this.name} reads the films`,
            300,
            async () => {
                const { Items } = await this.call<{ Items: Film[] }>(
                    'GET',
                    `/Items?userId=${this.userId}&recursive=true&includeItemTypes=Movie&fields=MediaStreams,Path`
                );
                return (
                    Items.length === count &&
                    Items.every((item) => item.MediaStreams?.length) &&
                    Items
                );
            }
        );
        const seconds = (Date.now() - begin) / 1000;
        // Pictures and the rest: the measures wait for a server that has nothing else to do.
        await until(`${this.name} is at rest`, 900, async () => {
            const tasks = await this.call<{ State: string }[]>(
                'GET',
                '/ScheduledTasks'
            );
            return tasks.every(({ State }) => State === 'Idle');
        });
        return seconds;
    }

    protected async configure() {
        // As it is after the setup.
    }

    /** Seconds of processor the container has used. */
    cpu() {
        const stat = docker(
            'exec',
            this.container,
            'cat',
            '/sys/fs/cgroup/cpu.stat'
        );
        return Number(/usage_usec (\d+)/.exec(stat)?.[1]) / 1e6;
    }

    /** Megabytes the server itself holds, without what the system keeps of its files. */
    memory() {
        const stat = docker(
            'exec',
            this.container,
            'cat',
            '/sys/fs/cgroup/memory.stat'
        );
        return Number(/^anon (\d+)/m.exec(stat)?.[1]) / 1e6;
    }

    /** The film as one that was never played: it starts at its beginning. */
    forget = ({ Id }: Film) =>
        this.call('DELETE', `/UserPlayedItems/${Id}?userId=${this.userId}`);

    /** The first FFmpeg since a date, as the server wrote it in its log: a short one may be gone already. */
    ffmpeg(since: Date) {
        const lines = this.logs('--since', since.toISOString()).split('\n');
        return lines.find((line) => /ffmpeg .* -i .* -map /.test(line)) ?? null;
    }

    logs(...args: string[]) {
        const { stdout, stderr } = spawnSync(
            'docker',
            ['logs', ...args, this.container],
            { encoding: 'utf8', maxBuffer: 1 << 28 }
        );
        return stdout + stderr;
    }

    remove() {
        try {
            docker('rm', '-f', '-v', this.container);
        } catch {
            // It was not there.
        }
    }

    abstract signIn(page: Page): Promise<void>;

    abstract playButton(page: Page): Locator;

    /** Where the viewer presses to jump. */
    abstract line(page: Page): Locator;

    details = (item: Film) =>
        `${this.url}/web/#/details?id=${item.Id}&serverId=${item.ServerId}`;
}

export class Tesserafin extends Server {
    override async signIn(page: Page) {
        await page.goto(`${this.url}/web/#/login`);
        await page.getByLabel(/^User/).first().fill(USER);
        await page
            .getByLabel(/^Password/)
            .first()
            .fill(PASSWORD);
        await page.getByRole('button', { name: 'Sign In' }).click();
        await page.waitForURL('**/#/home**');
    }

    override playButton(page: Page) {
        return page
            .locator('[data-detail-section="mainDetailButtons"]')
            .getByRole('button', { name: /^(Play|Resume)/ })
            .first();
    }

    override line(page: Page) {
        return page.locator('.rf-player-line__track').first();
    }
}

export class Jellyfin extends Server {
    override readonly hardware?: string;

    constructor({ hardware, ...options }: Options & { hardware?: string }) {
        super(options);
        this.hardware = hardware;
    }

    /** Hardware is off until the owner turns it on: `hardware` is what they would choose here. */
    protected override async configure() {
        if (!this.hardware) return;
        const encoding = await this.call<object>(
            'GET',
            '/System/Configuration/encoding'
        );
        await this.call('POST', '/System/Configuration/encoding', {
            ...encoding,
            HardwareAccelerationType: this.hardware,
            VaapiDevice: this.device,
            EnableTonemapping: true,
            EnableHardwareEncoding: true,
            HardwareDecodingCodecs: [
                'h264',
                'hevc',
                'mpeg2video',
                'vc1',
                'vp9',
                'av1'
            ],
            EnableDecodingColorDepth10Hevc: true
        });
        // It looks at what the card can do when it starts, and only there.
        docker('restart', this.container);
        await until(`${this.name} starts again`, 180, () =>
            this.call<object>('GET', '/System/Configuration')
        );
    }

    override async signIn(page: Page) {
        await page.goto(`${this.url}/web/#/login`);
        const manual = page.locator('.btnManual');
        const name = page.locator('#txtManualName');
        // Without a public user the page goes to the form by itself, a moment after it showed the button.
        await expect(async () => {
            if (!(await name.isVisible())) await manual.click({ timeout: 500 });
            await expect(name).toBeVisible({ timeout: 500 });
        }).toPass({ timeout: 30_000 });
        await name.fill(USER);
        await page.locator('#txtManualPassword').fill(PASSWORD);
        await page.locator('.manualLoginForm button[type=submit]').click();
        await page.waitForURL('**/#/home**');
    }

    override playButton(page: Page) {
        return page
            .locator('.itemDetailPage:not(.hide) .btnPlay:visible')
            .first();
    }

    override line(page: Page) {
        return page.locator('.osdPositionSlider').first();
    }
}
