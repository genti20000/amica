// Keep the exact original JPEG; pencil treatment is a reversible SVG overlay.
export const photos={
 'The Ex Factor':[560,143,128,128], 'Peachy Pamela':[719,153,126,118],
 'Little Miss Perfect':[876,137,118,134], 'Dirty Diana':[558,314,135,109],
 'Izzy Picante':[722,308,118,115], 'Deep Rum Debbie':[875,309,118,114],
 'Lucy Colada':[567,462,107,118], 'Olivia Old Fashioned':[717,483,125,94],
 'Sophie in Soho':[881,462,112,118], 'Espresso Emily':[720,631,110,77],
 'Holly Bloom':[39,934,108,154], 'Rosa Sarti':[153,933,105,155],
 'Spritz Me Megan':[269,932,106,155], 'Aperol Olivia':[269,932,106,155],
 'Campari Carla':[382,933,108,155], 'Shirley Temple':[45,1273,133,106],
 'Minty Molly':[201,1271,130,108], 'Passionate Amy':[359,1270,132,109]
};

// Pixel bounds of the glass and garnish, excluding asymmetric cast shadows.
// All images have the same viewport, but the glass itself is the optical centre.
export const subjects={
 'The Ex Factor':[570,143,75,125], 'Peachy Pamela':[723,161,90,107],
 'Little Miss Perfect':[884,140,81,130], 'Dirty Diana':[566,326,88,95],
 'Izzy Picante':[735,310,76,111], 'Deep Rum Debbie':[885,310,86,111],
 'Lucy Colada':[574,468,77,110], 'Olivia Old Fashioned':[724,489,85,86],
 'Sophie in Soho':[890,466,73,110], 'Espresso Emily':[729,633,79,73],
 'Holly Bloom':[45,939,84,145], 'Rosa Sarti':[160,934,83,150],
 'Spritz Me Megan':[275,933,82,151], 'Aperol Olivia':[275,933,82,151],
 'Campari Carla':[389,935,83,149], 'Shirley Temple':[58,1274,89,102],
 'Minty Molly':[208,1276,87,101], 'Passionate Amy':[369,1277,85,98]
};
export function photoGeometry(name){
 const [x,y,w,h]=photos[name], [gx,gy,gw,gh]=subjects[name];
 const cx=gx+gw/2,cy=gy+gh/2;
 // Single isotropic scale. Fit the full crop in the frame and center the glass,
 // not the shadow or the crop rectangle. No independent X/Y scaling.
 const scale=Math.min(128/gh,118/gw,86/Math.max(cx-x,x+w-cx),71/Math.max(cy-y,y+h-cy));
 return {x,y,w,h,cx,cy,scale,tx:90-cx*scale,ty:75-cy*scale};
}
export function cocktailPhoto(name){
 const {x,y,w,h,scale,tx,ty}=photoGeometry(name);
 const slug=name.toLowerCase().replace(/[^a-z]+/g,'-');
 const id='glass-photo-'+slug;
 return '<svg class="glass-art" aria-hidden="true" focusable="false" viewBox="0 0 180 150" preserveAspectRatio="xMidYMid meet" xmlns="http://www.w3.org/2000/svg"><defs>'+
 '<clipPath id="'+id+'" clipPathUnits="userSpaceOnUse"><rect x="'+x+'" y="'+y+'" width="'+w+'" height="'+h+'"/></clipPath>'+
 '<filter id="pencil-'+slug+'" filterUnits="userSpaceOnUse" x="'+(x-4)+'" y="'+(y-4)+'" width="'+(w+8)+'" height="'+(h+8)+'" color-interpolation-filters="sRGB">'+
 '<feComponentTransfer in="SourceGraphic" result="paper"><feFuncR type="linear" slope="1.055"/><feFuncG type="linear" slope="1.10"/><feFuncB type="linear" slope="1.16"/></feComponentTransfer>'+
 '<feColorMatrix in="paper" type="saturate" values=".55" result="muted"/>'+
 '<feComponentTransfer in="muted" result="wash"><feFuncR type="linear" slope=".9" intercept=".10"/><feFuncG type="linear" slope=".9" intercept=".10"/><feFuncB type="linear" slope=".9" intercept=".10"/></feComponentTransfer>'+
 '<feColorMatrix in="paper" type="saturate" values="0" result="gray"/>'+
 '<feGaussianBlur in="gray" stdDeviation=".32" result="softGray"/>'+
 '<feConvolveMatrix in="softGray" order="3" kernelMatrix="-1 -1 -1 -1 8 -1 -1 -1 -1" divisor="1" preserveAlpha="true" result="edge"/>'+
 '<feComponentTransfer in="edge" result="ink"><feFuncR type="linear" slope="-.83" intercept="1"/><feFuncG type="linear" slope="-.83" intercept="1"/><feFuncB type="linear" slope="-.83" intercept="1"/></feComponentTransfer>'+
 '<feBlend in="wash" in2="ink" mode="multiply" result="sketched"/><feFlood flood-color="#fbf5e9" result="menuPaper"/><feBlend in="sketched" in2="menuPaper" mode="multiply"/></filter></defs>'+
 '<g transform="translate('+tx+' '+ty+') scale('+scale+')"><g clip-path="url(#'+id+')"><image filter="url(#pencil-'+slug+')" href="/images/drinks/illustrated-glasses.jpg" x="0" y="0" width="1024" height="1536" preserveAspectRatio="xMidYMid meet"/></g></g></svg>';
}
