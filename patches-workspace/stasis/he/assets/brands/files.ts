export const counts={A:40,B:35,C:32,D:106}
export const frames=Object.entries(counts).flatMap(([k,n])=>Array.from({length:n},(_,i)=>'vend'+k+i+'.png'))
export const brandFiles=['annex.png','mess.png',...frames]
