import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Animated, Easing, PanResponder, StyleSheet, useWindowDimensions } from 'react-native';

export type PageStep = -1 | 1;

export function SetPager({
  canGo,
  onGo,
  children,
}: {
  canGo: (step: PageStep) => boolean;
  onGo: (step: PageStep) => void;
  children: ReactNode;
}) {
  const { width } = useWindowDimensions();
  const [offset] = useState(() => new Animated.Value(0));

  const latest = useRef({ canGo, onGo, width });
  useEffect(() => {
    latest.current = { canGo, onGo, width };
  });

  // External: React's ref rule can't see that the handlers read the ref only during gestures, never during render.
  // eslint-disable-next-line react-hooks/refs
  const [responder] = useState(() =>
    PanResponder.create({
      onMoveShouldSetPanResponder: (_, g) => Math.abs(g.dx) > 12 && Math.abs(g.dx) > Math.abs(g.dy) * 1.5,
      onPanResponderMove: (_, g) => {
        const allowed = latest.current.canGo(g.dx < 0 ? 1 : -1);
        offset.setValue(allowed ? g.dx : g.dx * 0.25);
      },
      onPanResponderRelease: (_, g) => {
        const { canGo: can, onGo: go, width: w } = latest.current;
        const step: PageStep = g.dx < 0 ? 1 : -1;
        const far = Math.abs(g.dx) > w * 0.25 || Math.abs(g.vx) > 0.5;
        if (!far || !can(step)) {
          Animated.spring(offset, { toValue: 0, useNativeDriver: true, bounciness: 6 }).start();
          return;
        }
        Animated.timing(offset, { toValue: -step * w, duration: 140, useNativeDriver: true }).start(() => {
          go(step);
          offset.setValue(step * w);
          Animated.timing(offset, {
            toValue: 0,
            duration: 180,
            easing: Easing.out(Easing.cubic),
            useNativeDriver: true,
          }).start();
        });
      },
      onPanResponderTerminate: () => {
        Animated.spring(offset, { toValue: 0, useNativeDriver: true }).start();
      },
    }),
  );

  return (
    <Animated.View style={[styles.page, { transform: [{ translateX: offset }] }]} {...responder.panHandlers}>
      {children}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  page: { alignSelf: 'stretch', alignItems: 'center' },
});
