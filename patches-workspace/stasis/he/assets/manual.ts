import {createCanvas} from '@napi-rs/canvas'
// Keep the dialogue image bounds intact while the original image is displayed below the text.
export function transparentDialog(){return createCanvas(1280,720).toBuffer('image/png')}
