// Use the unchanged original menu art. Tight view boxes isolate each full drink,
// rather than recreating its glass, colour, detail or garnish.
// The rendering-only filter neutralises cream paper and adds a soft pencil edge.
export const photos={
 'The Ex Factor':[560,143,128,128], 'Peachy Pamela':[719,153,126,118],
 'Little Miss Perfect':[876,137,118,134], 'Dirty Diana':[558,314,135,109],
 'Izzy Picante':[722,308,118,115], 'Deep Rum Debbie':[875,309,118,114],
 'Lucy Colada':[567,462,107,118], 'Olivia Old Fashioned':[717,483,125,94],
 'Sophie in Soho':[881,462,112,118], 'Espresso Emily':[720,631,110,77],
 'Holly Bloom':[39,934,108,154], 'Rosa Sarti':[153,933,105,155],
 'Aperolita':[269,932,106,155], 'Aperol Olivia':[269,932,106,155],
 'Campari Carla':[382,933,108,155], 'Shirley Temple':[45,1273,133,106],
 'Minty Molly':[201,1271,130,108], 'Passionate Amy':[359,1270,132,109]
};
export function cocktailPhoto(name){
 const [x,y,w,h]=photos[name];
 const slug=name.toLowerCase().replace(/[^a-z]+/g,'-');
 const id='glass-photo-'+slug;
 const maximumHeight=132,maximumWidth=150;
 const scale=Math.min(maximumHeight/h,maximumWidth/w);
 const width=w*scale,height=h*scale;
 // Same transparent frame for every card. Align the bottoms; preserve aspect ratio.
 // A nested SVG crops the original without altering the original source file.
 return '<svg class="glass-art" aria-hidden="true" focusable="false" viewBox="0 0 180 150" xmlns="http://www.w3.org/2000/svg"><defs>'+
 '<clipPath id="'+id+'"><rect x="'+x+'" y="'+y+'" width="'+w+'" height="'+h+'"/></clipPath>'+
 '<filter id="pencil-'+slug+'" filterUnits="userSpaceOnUse" x="'+x+'" y="'+y+'" width="'+w+'" height="'+h+'" color-interpolation-filters="sRGB">'+
 '<feComponentTransfer in="SourceGraphic" result="paper"><feFuncR type="linear" slope="1.055"/><feFuncG type="linear" slope="1.10"/><feFuncB type="linear" slope="1.16"/></feComponentTransfer>'+
 '<feColorMatrix in="paper" type="saturate" values=".82" result="wash"/>'+
 '<feColorMatrix in="paper" type="saturate" values="0" result="gray"/>'+
 '<feConvolveMatrix in="gray" order="3" kernelMatrix="0 1 0 1 -4 1 0 1 0" divisor="1" preserveAlpha="true" result="edge"/>'+
 '<feComponentTransfer in="edge" result="ink"><feFuncR type="linear" slope="-.45" intercept="1"/><feFuncG type="linear" slope="-.45" intercept="1"/><feFuncB type="linear" slope="-.45" intercept="1"/></feComponentTransfer>'+
 '<feBlend in="wash" in2="ink" mode="multiply"/></filter></defs>'+
 '<svg x="'+((180-width)/2)+'" y="'+(142-height)+'" width="'+width+'" height="'+height+'" viewBox="'+[x,y,w,h].join(' ')+'" overflow="hidden">'+
 '<g clip-path="url(#'+id+')"><image filter="url(#pencil-'+slug+')" href="/images/drinks/illustrated-glasses.jpg" width="1024" height="1536"/></g></svg></svg>';
}
