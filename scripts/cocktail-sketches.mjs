// Original, background-free vector illustrations inspired by the menu reference.
// Colour and glass silhouette suggest the cocktail; garnishes are deliberately abstract.
export const sketches = {
 'The Ex Factor':['highball','#cb6651','passion'],
 'Peachy Pamela':['rocks','#d49b42','peach'],
 'Little Miss Perfect':['balloon','#d1b760','leaf'],
 'Dirty Diana':['rocks','#9d3441','twist'],
 'Izzy Picante':['highball','#cf8b49','lime'],
 'Deep Rum Debbie':['highball','#be9138','leaf'],
 'Lucy Colada':['hurricane','#ddccab','leaf'],
 'Olivia Old Fashioned':['rocks','#ad7433','twist'],
 'Sophie in Soho':['highball','#a8b16b','lime'],
 'Espresso Emily':['coupe','#674032','coffee'],
 'Holly Bloom':['balloon','#c18a9c','leaf'],
 'Rosa Sarti':['balloon','#c67475','citrus'],
 'Aperolita':['balloon','#d98b48','citrus'],
 'Aperol Olivia':['balloon','#d98b48','citrus'],
 'Campari Carla':['balloon','#b74648','citrus'],
 'Shirley Temple':['rocks','#cc6d6b','lime'],
 'Minty Molly':['rocks','#96aa79','leaf'],
 'Passionate Amy':['rocks','#dab459','passion']
};
const forms={
 highball:{rim:[90,34,33,7], bowl:'M57 34 Q58 75 63 126 Q89 135 117 126 Q122 77 123 34', liquid:'M60 48 Q90 56 120 48 L115 124 Q90 132 65 124Z', contour:'M62 42 L68 123 M67 129 Q90 134 113 129 M118 44 L113 121', ice:'M66 48 l17 -6 8 16 -13 14 -13 -8Z M93 58 l16 -8 8 14 -7 16 -17 -3Z M70 83 l15 -8 13 17 -9 20 -17 -8Z M99 89 l13 -5 -2 26 -12 -2Z', facets:'M68 116 l11 -15 11 16 11 -15 12 15 M69 119 l10 7 11 -9 11 9 11 -7'},
 rocks:{rim:[90,55,47,9],bowl:'M43 55 Q47 96 52 124 Q89 137 128 124 Q133 91 137 55',liquid:'M47 70 Q90 80 133 70 L126 121 Q89 132 54 121Z', contour:'M48 60 L56 119 M130 62 L124 121 M52 127 Q90 139 128 127',ice:'M57 71 l18 -15 20 11 -4 18 -21 8Z M98 70 l15 -14 15 13 -8 23 -22 -5Z M78 90 l17 -9 16 14 -10 16 -22 -4Z',facets:'M55 107 l17 -18 18 18 18 -18 17 18 M55 107 l17 19 18 -19 18 19 17 -19 M62 122 l10 -8 18 16 18 -16 10 8'},
 balloon:{rim:[90,30,38,7],bowl:'M52 30 C45 43 39 61 44 77 C49 93 70 104 90 107 C110 103 131 94 136 77 C141 60 135 44 128 30',liquid:'M46 53 Q90 64 134 53 Q144 90 90 103 Q36 90 46 53Z',stem:'M88 106 L87 130 Q84 134 66 136 Q56 140 90 142 Q124 140 114 136 Q96 133 93 130 L92 106 M67 138 Q90 143 113 138',contour:'M53 38 Q41 65 55 85 M130 40 Q142 71 122 89 M70 97 Q90 104 111 96',ice:'M55 58 l15 -14 17 10 -2 20 -20 5Z M89 55 l17 -12 16 16 -8 18 -20 -2Z M76 79 l13 -12 18 11 -8 15 -18 0Z',facets:'M51 78 Q90 110 130 78'},
 hurricane:{rim:[90,32,35,7],bowl:'M55 32 C48 50 69 65 62 80 C48 106 73 117 90 116 C107 117 132 106 118 80 C111 65 132 50 125 32',liquid:'M55 47 Q90 56 125 47 C126 62 111 69 119 84 C130 106 105 113 90 113 C75 113 50 106 61 84 C69 69 54 62 55 47Z', stem:'M88 116 L87 132 Q82 135 71 136 Q60 140 90 142 Q120 140 109 136 Q98 135 93 132 L92 116',contour:'M57 39 C54 52 72 66 67 79 C58 97 69 106 83 109 M122 41 Q115 59 116 76',ice:'M65 50 l18 -10 14 14 -8 12 -20 -2Z M100 49 l13 -5 8 13 -6 13 -13 -4Z',facets:'M66 103 Q90 117 114 103'},
 coupe:{rim:[90,50,53,10],bowl:'M37 50 Q43 92 90 105 Q137 92 143 50',liquid:'M41 57 Q90 72 139 57 Q129 89 90 101 Q51 89 41 57Z',stem:'M88 105 L87 131 Q80 135 64 136 Q50 140 90 142 Q130 140 116 136 Q99 135 93 131 L92 105 M65 138 Q90 142 115 138',contour:'M44 65 Q56 88 82 97 M136 64 Q128 90 101 98',ice:'',facets:'M47 69 Q90 83 133 69'}
};
const garnish=(kind, f)=>{
 if(kind==='coffee') return '<g fill="#674032" stroke="#583632" stroke-width=".7"><ellipse cx="83" cy="50" rx="4" ry="2.4" transform="rotate(-25 83 50)"/><ellipse cx="95" cy="54" rx="4" ry="2.4" transform="rotate(26 95 54)"/><path d="M80 51l6-2M92 52l6 4" stroke="#f9e8ca"/></g>';
 const [cx,y,rx]=f.rim, x=cx+rx-8;
 if(kind==='leaf')return '<g stroke="#66734a" stroke-width="1.15" stroke-linejoin="round" fill="#a1ae7b" fill-opacity=".40"><path d="M'+(x-14)+' '+(y+5)+' q8 -19 0 -28 q-9 15 0 28Z M'+(x-13)+' '+(y+5)+' q16 -23 23 -19 q-1 17 -23 19Z"/><path fill="none" d="M'+(x-14)+' '+(y+6)+'l0 -21m0 20l19 -15"/></g>';
 if(kind==='twist')return '<path d="M'+(x-18)+' '+(y-3)+'q8 -22 22 -15q-12 2 -13 20q-5 8 -9 -5Z" stroke="#946134" stroke-width="1.2" fill="#d5ae64" fill-opacity=".67"/>';
 const colour=kind==='lime'?'#91a562':kind==='peach'?'#d79b66':kind==='passion'?'#bb8d52':'#d59358';
 return '<g transform="translate('+x+' '+(y-3)+') rotate(17)" stroke="#8f643d" stroke-width=".9" fill="'+colour+'" fill-opacity=".55"><path d="M-13 0 A13 13 0 0 1 13 0Z"/><path d="M-10 -1 A10 10 0 0 1 10 -1 M0 0L-7 -7 M0 0V-10 M0 0L7 -7" fill="none"/></g>';
};
export function cocktailSketch(name) {
 const [style,colour,touch]=sketches[name], f=forms[style];
 const id='wash-'+name.toLowerCase().replace(/[^a-z]+/g,'-');
 const [cx,y,rx,ry]=f.rim;
 // Small irregular cross-hatching gives the colour wash an engraved, editorial feel.
 const hatch=Array.from({length:19},(_,i)=>'<path d="M'+(28+i*7)+' 136 L'+(68+i*7)+' 43" opacity="'+(i%3===0?'.29':'.12')+'"/>').join('');
 const speck=Array.from({length:22},(_,i)=>'<circle cx="'+(50+(i*37)%80)+'" cy="'+(53+(i*23)%67)+'" r="'+(i%4===0?'.9':'.48')+'"/>').join('');
 return '<svg class="glass-art" aria-hidden="true" focusable="false" viewBox="0 0 180 150" xmlns="http://www.w3.org/2000/svg"><defs><clipPath id="'+id+'"><path d="'+f.liquid+'"/></clipPath></defs>'+
 '<g stroke-linecap="round" stroke-linejoin="round"><path d="'+f.liquid+'" fill="'+colour+'" fill-opacity=".44"/>'+
 '<g clip-path="url(#'+id+')" stroke="'+colour+'" fill="none" stroke-width=".8">'+hatch+'<g fill="'+colour+'" stroke="none" opacity=".55">'+speck+'</g></g>'+
 (f.ice?'<path d="'+f.ice+'" fill="#fff8e9" fill-opacity=".54" stroke="#916c58" stroke-opacity=".52" stroke-width=".8"/>':'<path d="M42 56 Q90 70 138 56" fill="none" stroke="#bd9671" stroke-width="6" stroke-opacity=".65"/>')+
 '<g stroke="#683b3b" fill="none"><path d="'+f.bowl+'" stroke-width="1.5"/><ellipse cx="'+cx+'" cy="'+y+'" rx="'+rx+'" ry="'+ry+'" stroke-width="1.3"/><path d="'+f.contour+'" stroke-width=".85" opacity=".7"/><path d="'+f.facets+'" stroke-width=".75" opacity=".6"/>'+(f.stem?'<path d="'+f.stem+'" stroke-width="1.3"/>':'')+'</g>'+
 garnish(touch,f)+'</g></svg>';
}
