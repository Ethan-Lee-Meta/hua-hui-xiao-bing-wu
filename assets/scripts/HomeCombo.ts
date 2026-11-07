/** Consecutive successful home dispatches, without adding a timer or a gameplay rule. */
export class HomeCombo{
    count=0;run=0;
    accept(changed:boolean,home:boolean):number{if(changed&&home)this.count++;else this.reset();return this.count>=3?this.count:0;}
    reset():void{this.count=0;this.run++;}
}
