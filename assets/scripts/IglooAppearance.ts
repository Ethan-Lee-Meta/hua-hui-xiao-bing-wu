// Measurements are relative to each house sprite's displayed width, with its feet at y=0.
const ENTRANCES = [
    { x: 0, sill: .13, width: .28, height: .26 },
    { x: 0, sill: .135, width: .273, height: .267 },
    { x: -.216, sill: .133, width: .233, height: .232 },
] as const;

export function iglooAppearance(shape: number, state: number, residents: number) {
    const shapeIndex = ((shape % 3) + 3) % 3;
    const pose = ((state % 4) + 4) % 4;
    // A welcome animation must keep the current residents in the doorway.
    const doorFrame = residents > 1 ? 3 : residents === 1 ? 2 : pose;
    return {
        frame: shapeIndex === 0 ? doorFrame : shapeIndex + 3,
        doorFrame,
        inset: shapeIndex !== 0,
        entrance: ENTRANCES[shapeIndex],
    };
}
