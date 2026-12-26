import {
  PrototypeLines,
  PrototypeRows,
  PrototypeSurface,
} from "@/features/workspace/shared/loading/PrototypePrimitives";

export function HomeViewPrototype() {
  return (
    <PrototypeSurface className="home-check-in">
      <PrototypeLines count={1} />
      <PrototypeRows count={4} />
    </PrototypeSurface>
  );
}
