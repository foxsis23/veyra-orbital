import type { ElementType, ReactNode } from "react";
import { cn } from "../../lib/cn";

interface ContainerProps {
  as?: ElementType;
  className?: string;
  children: ReactNode;
}

/** Centered page column: max 1440px with the fluid gutter. */
export function Container({ as: Tag = "div", className, children }: ContainerProps) {
  return <Tag className={cn("container-page", className)}>{children}</Tag>;
}
