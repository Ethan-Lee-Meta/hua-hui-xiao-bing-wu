/** Presentation-only projection. Changing a skin never changes logical occupancy. */
import {Cell,Direction} from './PuzzleRules';
export const DESIGN_WIDTH=540,DESIGN_HEIGHT=960;
export interface Point{x:number;y:number}
export interface SkinDefinition{version:1;id:string;name:string;background:{width:number;height:number;top:number};board:{top:number;bottom:number;topLeft:number;topRight:number;bottomLeft:number;bottomRight:number};houses:Record<Direction,{x:number;y:number;width:number}>;grid:{shadow:number[];line:number[];lineWidth:number};penguinScale:number;obstacleScale:number;houseShape:number}
export class BoardLayout{
    constructor(readonly rows:number,readonly cols:number,readonly skin:SkinDefinition){}
    point(u:number,v:number):Point{const b=this.skin.board,left=b.topLeft+(b.bottomLeft-b.topLeft)*v,right=b.topRight+(b.bottomRight-b.topRight)*v;return{x:left+(right-left)*u,y:b.top+(b.bottom-b.top)*v};}
    cell(row:number,col:number):Point{if(!Number.isInteger(row)||!Number.isInteger(col)||row<0||col<0||row>=this.rows||col>=this.cols)throw Error('Cell outside level');return this.point((col+.5)/this.cols,(row+.5)/this.rows);}
    cellSize(row:number):{width:number;height:number}{const left=this.point(0,(row+.5)/this.rows),right=this.point(1,(row+.5)/this.rows);return{width:(right.x-left.x)/this.cols,height:(this.skin.board.bottom-this.skin.board.top)/this.rows};}
    hit(p:Point):Cell|null{const b=this.skin.board,v=(p.y-b.top)/(b.bottom-b.top);if(v<0||v>=1)return null;const a=this.point(0,v),z=this.point(1,v),u=(p.x-a.x)/(z.x-a.x);return u<0||u>=1?null:{row:Math.floor(v*this.rows),col:Math.floor(u*this.cols)};}
}
export function validateSkin(s:SkinDefinition):void{if(!s||s.version!==1||!s.board||!s.houses)throw Error('Invalid skin');const b=s.board;for(const value of Object.values(b))if(!Number.isFinite(value))throw Error('Invalid board projection');if(b.bottom<=b.top||b.topRight<=b.topLeft||b.bottomRight<=b.bottomLeft)throw Error('Inverted board projection');}
