import { LazyMotion, MotionConfig } from "motion/react";
import type { PropsWithChildren } from "react";

const loadFeatures = () =>
  import("motion/react").then((res) => res.domAnimation);

export const CustomLazyMotion = ({ children }: PropsWithChildren) => {
  // pages appear without sliding for anyone who asks for reduced motion
  return (
    <MotionConfig reducedMotion="user">
      <LazyMotion strict features={loadFeatures}>
        {children}
      </LazyMotion>
    </MotionConfig>
  );
};
