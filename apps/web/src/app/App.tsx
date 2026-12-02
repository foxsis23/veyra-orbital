import { LazyMotion } from "motion/react";
import { RouterProvider } from "react-router";
import { router } from "./routes";

const loadMotionFeatures = () => import("./motionFeatures").then((mod) => mod.default);

export function App() {
  return (
    // `m.*` components draw animation features from here; the DOM feature set
    // loads as a separate chunk so it never blocks first paint.
    <LazyMotion features={loadMotionFeatures} strict>
      <RouterProvider router={router} />
    </LazyMotion>
  );
}
