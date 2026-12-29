// Pictures of the car picker: node cars.mjs
import { open } from './t.mjs'; const { b, p, errs, shot } = await open(1280, 720); await p.evaluate(() => { for (let i = 0; i < 4; i++) addPad(i); run(.1); for (let i = 0; i < 4; i++) tap(i, 0); });
for (let n = 0; n < 3; n++) { await p.evaluate(n => { for (let i = 0; i < 4; i++) for (let k = 0; k < (n ? 4 : i); k++) tap(i, 14); run(.3, true); }, n); await shot('cars' + n); console.log(await p.evaluate(() => [...document.querySelectorAll('.name')].map(e => e.textContent).join(', '))); }
console.log(errs); await b.close();
