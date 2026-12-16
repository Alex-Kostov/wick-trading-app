import { useEffect, useMemo } from 'react';
import { PointerType, useHoverGesture, usePanGesture, useSimultaneousGestures } from 'react-native-gesture-handler';
import { useSharedValue } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

import { tickHaptic } from '@/ui/haptics';

import { clampToPlot, indexAt, type Scale } from './scales';
import type { CrosshairState } from './useCrosshair';

type Point = { x: number; y: number };

/**
 * On web the browser must stay in charge of vertical scrolling. The detector has a prop for this,
 * but Gesture Handler 3.3 forgets it each time a gesture's settings are sent, so it goes in the
 * settings too. Those accept it without listing it in their type, hence `object`.
 */
const PAGE_STILL_SCROLLS: object = { touchAction: 'pan-y' };

/** Crosshair gestures. Built once, so a price tick never disturbs a finger on the chart. */
export function useChartGestures(scale: Scale, count: number, cross: CrosshairState) {
  const chart = useSharedValue({ scale, count });
  const hovering = useSharedValue(false);
  useEffect(() => chart.set({ scale, count }), [chart, scale, count]);

  const config = useMemo(() => {
    const select = ({ x, y }: Point) => {
      'worklet';
      const now = chart.get();
      const index = indexAt(now.scale, x, now.count);
      if (index !== cross.index.get()) {
        cross.index.set(index);
        scheduleOnRN(tickHaptic);
      }
      cross.y.set(clampToPlot(now.scale, y));
    };
    const release = () => {
      'worklet';
      if (!hovering.get()) cross.index.set(-1);
    };
    const follow = { ...PAGE_STILL_SCROLLS, onActivate: select, onUpdate: select, onDeactivate: release };
    return {
      // Sideways drags select at once. Up and down drags scroll the page, unless the finger rested first.
      drag: {
        ...follow,
        activeOffsetX: [-6, 6] as [number, number],
        failOffsetY: [-8, 8] as [number, number],
      },
      hold: { ...follow, activateAfterLongPress: 160 },
      hover: {
        ...PAGE_STILL_SCROLLS,
        // Browsers report a finger landing as hovering too.
        onBegin: (e: Point & { pointerType: PointerType }) => {
          'worklet';
          if (e.pointerType !== PointerType.MOUSE) return;
          hovering.set(true);
          select(e);
        },
        onUpdate: (e: Point) => {
          'worklet';
          if (hovering.get()) select(e);
        },
        onFinalize: () => {
          'worklet';
          if (!hovering.get()) return;
          hovering.set(false);
          cross.index.set(-1);
        },
      },
    };
  }, [chart, cross.index, cross.y, hovering]);

  return useSimultaneousGestures(
    usePanGesture(config.drag),
    usePanGesture(config.hold),
    useHoverGesture(config.hover),
  );
}
