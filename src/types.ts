export type Mode = 'rail'|'express'|'shinkansen'|'bus'|'walk'|'air'|'ferry'|'ropeway';
export interface Place { id:string; name:string; prefecture:string; region:string; lat:number; lon:number; category:string; description:string; industries?:string[]; model?:string; unescoId?:string|number; year?:number; }
export interface Route { id:string; from:string; to:string; mode:Mode; name:string; coordinates?:number[][]; simplified:boolean; }
export interface Branch {id:string;name:string;kind:string;stops:string[];routeIds:string[];}
export interface Chapter {id:string;name:string;from:string;to:string;branches:Branch[];chapterNumber?:number;}
export const modeNames:Record<Mode,string> = {rail:'在来線',express:'特急',shinkansen:'新幹線',bus:'バス',walk:'徒歩',air:'飛行機',ferry:'船・フェリー',ropeway:'ロープウェイ'};
export const modeColors:Record<Mode,string> = {rail:'#e69d52',express:'#d47482',shinkansen:'#d5ad48',bus:'#9e85b9',walk:'#709661',air:'#7399b9',ferry:'#429ca9',ropeway:'#7f8c69'};
