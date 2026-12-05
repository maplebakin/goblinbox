// Session-only navigation history. Saved cards remain the source of truth.
export function emptyTrail(){return {steps:[],index:-1};}

export function appendStep(trail,step){const steps=[...trail.steps.slice(0,trail.index+1),{mode:step.mode,anchorId:step.anchorId??null,picks:step.picks.map(p=>({...p}))}];return {steps,index:steps.length-1};}

export function jumpToStep(trail,index){if(!Number.isInteger(index)||index<0||index>=trail.steps.length||index===trail.index)return trail;return {...trail,index};}

export function currentStep(trail){return trail.steps[trail.index]??null;}

export function trailAnchors(trail){return new Set(trail.steps.slice(0,trail.index+1).filter(s=>s.anchorId!=null).map(s=>s.anchorId));}
