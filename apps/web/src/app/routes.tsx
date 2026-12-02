import { createBrowserRouter, type RouteObject } from "react-router";
import { LandingPage } from "../features/landing/LandingPage";
import { Layout } from "./Layout";
import { NotFound } from "./NotFound";
import { RouteFallback } from "./RouteFallback";

export const routes: RouteObject[] = [
  {
    element: <Layout />,
    HydrateFallback: RouteFallback,
    children: [
      { index: true, element: <LandingPage /> },
      {
        path: "reserve",
        // Code-split: the reserve flow is never in the landing page's initial chunk.
        lazy: async () => {
          const { ReservePage } = await import("../features/reserve/ReservePage");
          return { Component: ReservePage };
        },
      },
      { path: "*", element: <NotFound /> },
    ],
  },
];

export const router = createBrowserRouter(routes);
