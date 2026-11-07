import { Node, Layers, UITransform, Sprite, SpriteFrame, Texture2D, Rect, Size, Vec2 } from 'cc';
import { Direction, DIRECTIONS } from './PuzzleRules';
export type AtlasName = 'penguins' | 'igloos' | 'terrain';
export type PenguinAction = 'idle' | 'start' | 'slide' | 'brake' | 'bump' | 'enter' | 'sleep' | 'happy';
// Tight opaque bounds from generated alpha, with 4px transparent padding added at load.
const RECTS: Record<AtlasName, number[][]> = {
    penguins: [[35,69,283,291],[405,69,245,292],[762,67,288,291],[1160,70,246,291],[15,454,322,190],[382,448,316,195],[745,458,320,185],[1109,451,318,192],[36,812,269,195],[395,732,298,289],[760,738,290,285],[1117,728,299,295]],
    igloos: [[34,57,449,406],[546,57,449,406],[1057,57,449,406],[34,567,449,407],[529,544,480,433],[1045,645,471,323]],
    terrain: [[43,120,394,292],[475,120,388,292],[909,121,392,291],[1342,116,397,296],[74,497,329,330],[490,483,357,338],[936,495,331,321],[1346,530,397,281]],
};
const SOURCE_SIZE:Record<AtlasName,[number,number]>={penguins:[1448,1086],igloos:[1536,1024],terrain:[1774,887]};
export function makeFrame(texture: Texture2D, atlas: AtlasName, index: number): SpriteFrame {
    const b = RECTS[atlas][index];
    if (!b) throw new RangeError(`Missing ${atlas} frame ${index}`);
    const [sw,sh]=SOURCE_SIZE[atlas],sx=texture.width/sw,sy=texture.height/sh;
    const r = new Rect((b[0]-4)*sx,(b[1]-4)*sy,(b[2]+8)*sx,(b[3]+8)*sy);
    const frame = new SpriteFrame(); frame.texture = texture; frame.rect = r; frame.originalSize = new Size(r.width,r.height); frame.offset = new Vec2(); frame.packable = false;
    return frame;
}
export function actorFrame(direction: Direction, action: PenguinAction): number {
    if (action === 'sleep') return 8;
    if (action === 'bump') return 9;
    if (action === 'happy') return 10;
    return DIRECTIONS.indexOf(direction) + (action === 'slide' || action === 'enter' ? 4 : 0);
}
export function uiNode(name: string, parent: Node, width = 1, height = 1): Node {
    const node = new Node(name); node.layer = Layers.Enum.UI_2D; node.setParent(parent); node.addComponent(UITransform).setContentSize(width,height); return node;
}
export function setImage(node: Node, frame: SpriteFrame, width: number, height?: number, feet = true): void {
    const transform = node.getComponent(UITransform) ?? node.addComponent(UITransform);
    const sprite = node.getComponent(Sprite) ?? node.addComponent(Sprite);
    sprite.sizeMode = Sprite.SizeMode.CUSTOM; sprite.spriteFrame = frame;
    transform.setAnchorPoint(0.5,feet ? 0 : 0.5);
    transform.setContentSize(width,height ?? width * frame.rect.height / frame.rect.width);
}
