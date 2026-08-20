export const MAX_GEOMETRY_LENGTH_METRES = 1_000_000;

export class GeometryError extends Error {}

export type Point = Readonly<{ x: number; y: number }>;
export type Line = Readonly<{ start: Point; end: Point }>;
export type Rectangle = Readonly<{ kind: 'rectangle'; length: number; width: number }>;
export type Circle = Readonly<{ kind: 'circle'; radius: number }>;
export type ExplicitArea = Readonly<{ kind: 'area'; area: number }>;
export type AreaPrimitive = Rectangle | Circle | ExplicitArea;

function assertLength(value: number, label: string): void {
    if (!Number.isFinite(value) || value < 0 || value > MAX_GEOMETRY_LENGTH_METRES) {
        throw new GeometryError(`${label} must be a finite value from 0 to ${MAX_GEOMETRY_LENGTH_METRES} metres.`);
    }
}

function assertArea(value: number, label: string): void {
    const maximum = MAX_GEOMETRY_LENGTH_METRES ** 2;
    if (!Number.isFinite(value) || value < 0 || value > maximum) {
        throw new GeometryError(`${label} must be a finite value from 0 to ${maximum} square metres.`);
    }
}

export function lineLength(line: Line): number {
    assertLength(Math.abs(line.start.x), 'Start x');
    assertLength(Math.abs(line.start.y), 'Start y');
    assertLength(Math.abs(line.end.x), 'End x');
    assertLength(Math.abs(line.end.y), 'End y');
    const length = Math.hypot(line.end.x - line.start.x, line.end.y - line.start.y);
    assertLength(length, 'Line length');
    return length;
}

export function rectangleArea(rectangle: Rectangle): number {
    assertLength(rectangle.length, 'Rectangle length');
    assertLength(rectangle.width, 'Rectangle width');
    return rectangle.length * rectangle.width;
}

export function circleArea(circle: Circle): number {
    assertLength(circle.radius, 'Circle radius');
    return Math.PI * circle.radius ** 2;
}

export function primitiveArea(primitive: AreaPrimitive): number {
    if (primitive.kind === 'rectangle') {
        return rectangleArea(primitive);
    }
    if (primitive.kind === 'circle') {
        return circleArea(primitive);
    }
    assertArea(primitive.area, 'Area');
    return primitive.area;
}

export function calculateMultiArea(
    included: readonly AreaPrimitive[],
    exclusions: readonly AreaPrimitive[] = [],
): Readonly<{ grossArea: number; excludedArea: number; netArea: number }> {
    const grossArea = included.reduce((total, primitive) => total + primitiveArea(primitive), 0);
    const excludedArea = exclusions.reduce((total, primitive) => total + primitiveArea(primitive), 0);
    assertArea(grossArea, 'Gross area');
    assertArea(excludedArea, 'Excluded area');

    if (excludedArea > grossArea) {
        throw new GeometryError('Excluded area cannot exceed gross area.');
    }

    return { grossArea, excludedArea, netArea: grossArea - excludedArea };
}
