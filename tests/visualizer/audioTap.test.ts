import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { AudioGraph } from '../../src/lib/audio/audioGraph';
import { AudioTap } from '../../src/lib/audio/audioTap';
import {
    FakeAudioContext,
    FakeNode,
    path
} from '../htmlAudioPlayer/fakeAudioContext';

class FakeAnalyser extends FakeNode {
    fftSize = 2048;
    getFloatTimeDomainData(out: Float32Array) {
        out.fill(0.25);
    }
}

class TapContext extends FakeAudioContext {
    createChannelSplitter() {
        return new FakeNode('splitter');
    }
    createAnalyser() {
        return new FakeAnalyser('analyser');
    }
}

let elem: HTMLAudioElement;
let graph: AudioGraph;

const source = () => FakeAudioContext.instances[0].sources[0];
const outputs = () => [...source().outputs].map((n) => n.kind).sort();

beforeEach(() => {
    FakeAudioContext.reset();
    elem = document.createElement('audio');
    graph = new AudioGraph(
        elem,
        () => TapContext as unknown as new () => AudioContext
    );
    graph.ensureGraph();
});

afterEach(() => {
    vi.restoreAllMocks();
});

describe('AudioTap', () => {
    it('refuses a graph that is not captured', () => {
        expect(() => new AudioTap(new AudioGraph(elem))).toThrow();
    });

    it('branches off the source without touching the audible path', () => {
        const tap = new AudioTap(graph);
        expect(outputs()).toEqual(['gain', 'gain']);
        tap.release();
        expect(path(source())).toEqual(['source', 'gain', 'destination']);
    });

    it('survives a route change', () => {
        const tap = new AudioTap(graph);
        const processor = new FakeNode('processor');
        graph.setRoute('oneamp', {
            gain: 1,
            processor: processor as unknown as AudioNode
        });
        expect(outputs()).toEqual(['gain', 'processor']);
        tap.release();
        expect(outputs()).toEqual(['processor']);
    });

    it('can be released after the graph', () => {
        const tap = new AudioTap(graph);
        graph.release();
        expect(() => tap.release()).not.toThrow();
    });

    it('undoes the element volume, and stays finite when muted', () => {
        const tap = new AudioTap(graph);
        const input = [...source().outputs][1] as unknown as GainNode;
        elem.volume = 0.1;
        tap.read();
        expect(input.gain.value).toBeCloseTo(10, 6);
        expect(tap.left).toHaveLength(1024);
        expect(tap.right[0]).toBe(0.25);
        elem.volume = 0;
        tap.read();
        expect(input.gain.value).toBe(1);
    });
});
