export type Vo=[number,string,number,number?]; // inicio, texto, fin máximo, mostrar subtítulo (0 = no)
export type Meta={id:string;n:number;slug:string;title:string;bpm:number;bars:number;style:string;root:number;mode:string;drop:number;end:number;brk?:[number,number];pl?:number;voz?:string;spd?:number;capY?:number;sfx:[number,string,number?,number?][];vo:Vo[]};
