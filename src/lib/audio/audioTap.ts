import type { AudioGraph } from './audioGraph';

/** Samples per channel in one window: what MilkDrop's analysis expects. */
const WINDOW = 1024;

/** Below this the element is as good as muted: there is nothing to restore. */
const MIN_VOLUME = 1e-6;

/**
 * Newest stereo samples of an AudioGraph's element, for visualisation. A
 * read-only branch: what reaches the speakers is unchanged.
 */
export class AudioTap {
    readonly graph: AudioGraph;
    readonly left = new Float32Array(WINDOW);
    readonly right = new Float32Array(WINDOW);
    private readonly input: GainNode;
    private readonly analysers: AnalyserNode[];

    constructor(graph: AudioGraph) {
        const ctx = graph.context;
        if (!ctx) throw new Error('the audio graph is not captured');
        this.graph = graph;
        // Up-mix mono first: a splitter would leave its right output silent.
        this.input = ctx.createGain();
        this.input.channelCount = 2;
        this.input.channelCountMode = 'explicit';
        this.input.channelInterpretation = 'speakers';
        const splitter = ctx.createChannelSplitter(2);
        this.input.connect(splitter);
        this.analysers = [0, 1].map((channel) => {
            const analyser = ctx.createAnalyser();
            analyser.fftSize = WINDOW;
            splitter.connect(analyser, channel);
            return analyser;
        });
        graph.addTap(this.input);
    }

    /** Refresh `left` and `right`. */
    read(): void {
        // The element applies its volume before the source node; undo it so a
        // quiet listener does not get a flat picture.
        const { volume } = this.graph.element;
        this.input.gain.value = volume > MIN_VOLUME ? 1 / volume : 1;
        this.analysers[0].getFloatTimeDomainData(this.left);
        this.analysers[1].getFloatTimeDomainData(this.right);
    }

    release(): void {
        this.graph.removeTap(this.input);
        this.input.disconnect();
    }
}
