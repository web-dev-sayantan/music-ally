import { Title } from "@solidjs/meta";
import type { RouteDefinition } from "@solidjs/router";
import { httpStatus } from "@solidjs/web";
import { paths } from "../router";

export const route = {
  preload: () => httpStatus(404),
} satisfies RouteDefinition;

export default function NotFound() {
  return (
    <main>
      <Title>Not Found - Riyaz Studio</Title>
      <h1>Page Not Found</h1>
      <p>
        <a href={paths()}>Return home</a>
      </p>
    </main>
  );
}
