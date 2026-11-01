import { SITE_URL } from '../config';
import type { State, City, Hood } from './places';
import type { Service } from '../data/services';
import type { Business } from './model';

/** Path from segments: ['tx','austin'] -> '/tx/austin/' */
export const href = (segs: string[]) => '/' + (segs.length ? segs.join('/') + '/' : '');
export const abs = (segs: string[]) => SITE_URL + href(segs);

export const sSegs = (st: State) => [st.slug];
export const cSegs = (c: City) => [c.state.slug, c.slug];
export const hSegs = (h: Hood) => [...cSegs(h.city), h.slug];
export const pSegs = (b: Business) => ['pro', b.slug];
export const svcSegs = (s: Service) => [s.slug];

export type Trail = [string, string[]][];
export const tHome = (): Trail => [['Home', []]];
export const tState = (st: State): Trail => [...tHome(), [st.name, sSegs(st)]];
export const tCity = (c: City): Trail => [...tState(c.state), [c.name, cSegs(c)]];
export const tHood = (h: Hood): Trail => [...tCity(h.city), [h.name, hSegs(h)]];
