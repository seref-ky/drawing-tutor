/* The instruction given to a vision model together with the photo. The model only reads; it must not judge or repair the drawing. */
(function (G) {
"use strict";
const prompt = (w, h) => `You are transcribing a technical drawing of one part from an image${w ? ` that is ${w} x ${h} pixels` : ""}. Return only JSON, no comments.

Important: copy what is on the paper, even where it looks wrong. The drawing may contain mistakes on purpose: missing lines, a solid line where a dashed one belongs, wrong numbers, a missing Ø. Do not correct, complete or make the views agree. Another program looks for the mistakes, and it can only find what you copy faithfully.

Coordinates are pixels in the image, x to the right, y down, origin at the top left. Be as exact as you can (a few pixels).

{
 "width": ${w || "<image width>"}, "height": ${h || "<image height>"},
 "system": 1,
 "views": [
  {"id": "A",
   "lines": [{"a": [x, y], "b": [x, y], "t": "visible"}],
   "circles": [{"c": [x, y], "r": radius, "t": "visible"}]}
 ],
 "dims": [
  {"view": "A", "kind": "horizontal", "a": x1, "b": x2, "at": y, "text": "40", "sure": 0.95},
  {"view": "A", "kind": "vertical", "a": y1, "b": y2, "at": x, "text": "25", "sure": 0.9},
  {"view": "B", "kind": "diameter", "a": [x, y], "at": [x, y], "text": "2X Ø10", "sure": 0.9}
 ]
}

Rules
1. "system": 3 if the drawing says third angle or carries that symbol, otherwise 1.
2. One entry in "views" for each separate view (front, top, side). Leave out isometric pictures, the frame and the title block.
3. "lines": every line of the part, outline included. Join pieces that lie on one straight line and have the same type; end a line where it stops or changes type. "t" is "visible" for thick solid lines, "hidden" for dashed lines, "center" for thin dash-dot lines. Dimension, extension and leader lines are not part of the part: leave them out.
4. Lines that are level or upright on the paper get equal y or equal x at both ends. Corners that meet on the paper share the same coordinates.
5. "dims": one entry per dimension. For "horizontal" a and b are the x positions of the two extension lines and "at" is the y of the dimension line; for "vertical" a and b are y positions and "at" is x. For a leader or arrow to a circle use "diameter": a is the centre of that circle, "at" is where the text is.
6. "text" is exactly what is written, with Ø, R and counts such as "2X" if they are there and without them if they are not.
7. "sure" from 0 to 1: how certain you are of the text. Use less than 0.75 when a digit could be read another way.`;
if (typeof module !== "undefined" && module.exports) module.exports = { prompt }; else G.DTPrompt = { prompt };
})(typeof globalThis !== "undefined" ? globalThis : this);
