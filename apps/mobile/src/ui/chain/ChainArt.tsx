// Chain race drawings with react-native-svg: chain links, the chain, the skeleton (loading and error), the branch
// tree and lane chains. Geometry lives in lib/chain-draw (tested); this file only paints.
import { memo, useEffect, useState } from 'react';
import { Animated, Easing } from 'react-native';
import Svg, { Circle, ClipPath, Defs, G, Path, Rect, Text as SvgText } from 'react-native-svg';

import { at, chainPath, layout, sample, type Avoid, type Drawing, type LinkState, type PlacedNode } from '@/lib/chain-draw';

export const Z = { page: '#0B1B3A', section: '#132A55', white: '#FFFFFF', muted: '#B6C2D9', dim: '#3A527F', fadeText: '#8FA0C2', accent: '#FFD60A', line: '#1D3566', bar: '#284777' };

// One link: face on (long) and side on (thin) links alternate. live = solid, wait = left half filled, fade = dim.
export function Link({ x, y, ang, i, state, me, scale = 1, id }: { x: number; y: number; ang: number; i: number; state: LinkState; me?: boolean; scale?: number; id: string }) {
  const face = i % 2 === 0, w = face ? 30 : 18, h = face ? 18 : 7, col = state === 'fade' ? Z.dim : Z.white;
  return (
    <G transform={`translate(${x} ${y}) rotate(${ang}) scale(${scale})`}>
      {state === 'wait' ? (
        <>
          <Defs><ClipPath id={id}><Rect x={-w / 2 - 3} y={-h / 2 - 3} width={w / 2 + 3} height={h + 6} /></ClipPath></Defs>
          <Rect x={-w / 2} y={-h / 2} width={w} height={h} rx={h / 2} fill={Z.white} clipPath={`url(#${id})`} />
        </>
      ) : null}
      <Rect x={-w / 2} y={-h / 2} width={w} height={h} rx={h / 2} fill={state === 'live' ? (face ? Z.page : col) : 'none'} stroke={me ? Z.accent : col} strokeWidth={face ? 5 : 4} />
      {state === 'live' && face ? <Rect x={-w / 2 + 5.5} y={-h / 2 + 5.5} width={w - 11} height={h - 11} rx={3} fill={col} /> : null}
    </G>
  );
}

// A short chain on a gentle wave: live links, two waiting, and the viewer's own (yellow) link at the end. Used by the
// intro popup and the guest view of the chain screen. Decoration only: hidden from screen readers.
const WAVE = ['live', 'live', 'live', 'live', 'live', 'live', 'wait', 'live', 'wait', 'live'] as const;
export function WaveChain({ width, idPrefix = 'in' }: { width: number; idPrefix?: string }) {
  const step = 21, n = Math.max(6, Math.min(WAVE.length + 1, Math.floor((width - 30) / step))), h = 64;
  const x0 = (width - (n - 1) * step) / 2;
  const pts = Array.from({ length: n }, (_, i) => {
    const x = x0 + i * step, a = (i / (n - 1)) * Math.PI * 1.4;
    return { x, y: h / 2 + Math.sin(a) * 14, ang: (Math.atan(Math.cos(a) * 14 * ((Math.PI * 1.4) / ((n - 1) * step))) * 180) / Math.PI };
  });
  if (width < 60) return null;
  return (
    <Svg width={width} height={h} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      {/* Links alternate face on and side on; the viewer's own (last) link is always a face on one. */}
      {pts.map((p, i) => <Link key={i} id={`${idPrefix}${i}`} x={p.x} y={p.y} ang={p.ang} i={i + ((n - 1) % 2)} state={i === n - 1 ? 'live' : WAVE[i % WAVE.length]} me={i === n - 1} />)}
    </Svg>
  );
}

export const ChainDrawing = memo(function ChainDrawing({ drawing, width, height, youLabel, avoid }: { drawing: Drawing; width: number; height: number; youLabel: string; avoid?: Avoid | null }) {
  if (width < 10 || height < 10) return null;
  const L = layout(drawing, width, height, avoid);
  const edge = L.me ? L.me.x > width - 50 : false;
  // Where the chain runs down to the left, the label goes to the right of the link, off the next links.
  const back = L.me ? Math.cos((L.me.ang * Math.PI) / 180) < -0.2 : false;
  return (
    <Svg width={width} height={height} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      {L.links.map((p, k) => <Link key={k} id={`w${k}`} x={p.x} y={p.y} ang={p.ang} i={p.i} state={p.state} me={p.me} scale={p.small ? 0.44 : 1} />)}
      {L.empty.map((p, k) => (
        <G key={`e${k}`} transform={`translate(${p.x} ${p.y}) rotate(${p.ang})`}>
          <Rect x={p.i % 2 === 0 ? -15 : -9} y={p.i % 2 === 0 ? -9 : -3.5} width={p.i % 2 === 0 ? 30 : 18} height={p.i % 2 === 0 ? 18 : 7} rx={p.i % 2 === 0 ? 9 : 3.5} fill="none" stroke={Z.dim} strokeWidth={3} strokeDasharray="4 4" />
        </G>
      ))}
      {L.me ? (
        <SvgText x={edge ? L.me.x - 20 : L.me.x + (back ? 14 : -24)} y={edge ? L.me.y + 4 : L.me.y + 30} textAnchor={edge ? 'end' : 'start'} fill={Z.accent} fontSize={12} fontWeight="700" fontFamily="InstrumentSans-700">{youLabel}</SvgText>
      ) : null}
    </Svg>
  );
});

// Where the next link would hook on (for the signature moment).
export function chainEnd(drawing: Drawing, width: number, height: number, avoid?: Avoid | null) { return layout(drawing, width, height, avoid).end; }

// Loading: dim links that glow one after another. Error: the same dim chain, broken in the middle.
export function Skeleton({ width, height, broken }: { width: number; height: number; broken?: boolean }) {
  const [glow] = useState(() => new Animated.Value(0));
  useEffect(() => {
    if (broken) return;
    const a = Animated.loop(Animated.sequence([Animated.timing(glow, { toValue: 1, duration: 700, easing: Easing.inOut(Easing.quad), useNativeDriver: true }), Animated.timing(glow, { toValue: 0, duration: 700, easing: Easing.inOut(Easing.quad), useNativeDriver: true })]));
    a.start(); return () => a.stop();
  }, [broken, glow]);
  if (width < 10 || height < 10) return null;
  const s = sample(chainPath(width, height)), links = [];
  for (let i = 0, l = 8; l < s.total - 20; i++, l += 21) {
    if (broken && l > s.total * 0.42 && l < s.total * 0.52) continue;
    const p = at(s, l);
    links.push(<Link key={i} id={`s${i}`} x={p.x} y={p.y} ang={p.ang} i={i} state="fade" />);
  }
  const svg = <Svg width={width} height={height}>{links}</Svg>;
  if (broken) return svg;
  return <Animated.View style={{ opacity: glow.interpolate({ inputRange: [0, 1], outputRange: [0.35, 0.8] }) }}>{svg}</Animated.View>;
}

// Branch tree: links from each person down to who brought them in. live thick, waiting dotted, faded dim.
// onBackground: a tap that hits no person (the transparent back plate is drawn first, so people stay on top of it).
export function Tree({ nodes, width, height, selected, onPick, onBackground }: { nodes: PlacedNode[]; width: number; height: number; selected: string | null; onPick: (n: PlacedNode) => void; onBackground?: () => void }) {
  if (width < 10 || height < 10) return null;
  return (
    <Svg width={width} height={height}>
      {onBackground ? <Rect x={0} y={0} width={width} height={height} fill="transparent" onPress={onBackground} /> : null}
      {nodes.filter((n) => n.parent).map((n) => {
        const p = n.parent!;
        return <Path key={`l${n.id}`} d={`M${p.x} ${p.y} C ${p.x} ${(p.y + n.y) / 2}, ${n.x} ${(p.y + n.y) / 2}, ${n.x} ${n.y}`} fill="none" stroke={n.state === 'fade' ? Z.dim : Z.white} strokeWidth={n.state === 'live' ? 4 : 2.5} strokeDasharray={n.state === 'wait' ? '2 7' : undefined} strokeLinecap="round" />;
      })}
      {nodes.map((n) => {
        const root = !n.parent, R = root ? 17 : 12, right = n.x > width - 70;
        const name = root ? n.name : n.label || n.name.length <= 6 ? n.name : n.name.slice(0, 5) + '…';
        const big = selected === n.id ? 1.2 : 1;
        return (
          <G key={n.id} transform={`translate(${n.x} ${n.y}) scale(${big})`} onPress={() => onPick(n)}>
            <Circle r={22} fill="transparent" />
            {!root && n.state === 'wait' ? (
              <>
                <Circle r={R} fill={Z.page} stroke={Z.white} strokeWidth={3.5} />
                <Path d={`M0 ${-R} A${R} ${R} 0 0 0 0 ${R}Z`} fill={Z.white} />
              </>
            ) : (
              <Circle r={R} fill={root ? Z.white : n.state === 'live' ? Z.white : Z.page} stroke={root ? Z.accent : n.state === 'fade' ? Z.dim : Z.white} strokeWidth={root ? 5 : 3.5} />
            )}
            {root ? <Path d="M-7 1l7-7 7 7M-7 8l7-7 7 7" fill="none" stroke={Z.page} strokeWidth={3} /> : null}
            {[true, false].map((halo) => (
              <SvgText
                key={halo ? 'h' : 't'}
                x={root ? 0 : n.label ? (right ? -R - 7 : R + 7) : 0}
                y={root ? 36 : n.label ? 4 : R + 15}
                textAnchor={root || !n.label ? 'middle' : right ? 'end' : 'start'}
                fill={halo ? Z.page : n.state === 'fade' ? Z.fadeText : Z.white}
                stroke={halo ? Z.page : undefined} strokeWidth={halo ? 5 : 0} strokeLinejoin="round" fontSize={12} fontWeight="600" fontFamily="InstrumentSans-600"
              >{name}</SvgText>
            ))}
          </G>
        );
      })}
    </Svg>
  );
}

// A lane: a row of chain links, length by live members.
export function LaneChain({ width, color }: { width: number; color: string }) {
  const n = Math.max(2, Math.round(width / 13));
  return (
    <Svg width={n * 13 + 6} height={22}>
      {Array.from({ length: n }, (_, k) => (k % 2 === 0
        ? <Rect key={k} x={k * 13 + 1} y={5} width={20} height={12} rx={6} fill="none" stroke={color} strokeWidth={3.5} />
        : <Rect key={k} x={k * 13 + 4} y={9} width={12} height={4} rx={2} fill={color} />))}
    </Svg>
  );
}

// Tier mark: one more chevron per tier (the logo's double chevron language).
export function TierMark({ level, color }: { level: number; color: string }) {
  return (
    <Svg width={42} height={38} viewBox="0 -8 42 46">
      {Array.from({ length: level }, (_, k) => <Path key={k} d={`M6 ${30 - k * 7}l15-13 15 13`} fill="none" stroke={color} strokeWidth={4} />)}
    </Svg>
  );
}
