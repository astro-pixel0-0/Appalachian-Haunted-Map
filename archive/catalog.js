export const categories = {
  cryptids: 'Cryptids', legends: 'Urban Legends', haunted: 'Haunted Places', disappearances: 'Disappearances',
  history: 'Historical Records', unexplained: 'Unexplained Events', media: 'Audio & Video', unsolved: 'Unsolved Cases'
};
export const grades = {
  folklore: 'Folklore', reported: 'Reported', documented: 'Documented'
};
export const gradeNotes = {
  folklore: 'A tradition or legend recorded by the cited source.',
  reported: 'The source records an account. Its explanation remains uncertain.',
  documented: 'The cited material documents the event, object or recording described.'
};
const npsCases = 'https://www.nps.gov/orgs/1563/cold-cases.htm';
const references = [
  {
    key:'mothman', title:'The Mothman of Point Pleasant', category:'cryptids', grade:'folklore',
    location:'Point Pleasant, WV', point:[38.84,-82.14], art:'mothman',
    summary:'On a November night in 1966, two couples described a winged figure with bright red eyes near Point Pleasant. West Virginia’s tourism office preserves their story as part of the town’s folklore.',
    timeline:'1966-11-15 | Two couples report an encounter in the Point Pleasant area.',
    sources:[['West Virginia Department of Tourism · The Mothman','https://wvtourism.com/who-is-the-mysterious-mothman/']]
  },
  {
    key:'flatwoods', title:'The Flatwoods encounter', category:'legends', grade:'folklore',
    location:'Flatwoods, WV', point:[38.72,-80.65], art:'first-contact',
    summary:'In the Braxton County account, a light crossing the sky drew local children and adults to a hillside. Their description of a tall figure with a pointed head became the Flatwoods Monster story. The county’s museum collects differing versions of the encounter.',
    timeline:'1952-09-12 | Residents follow a light toward a hillside near Flatwoods.',
    sources:[['Braxton County CVB · The Flatwoods Monster','https://braxtonwv.org/the-flatwoods-monster/'],['Flatwoods Monster Museum · Folklore and press accounts','https://braxtonwv.org/the-flatwoods-monster/folklore/']]
  },
  {
    key:'weston', title:'Weston State Hospital', category:'haunted', grade:'folklore',
    location:'Weston, WV', point:[39.04,-80.47], art:'the-asylum',
    summary:'The former state hospital in Weston now hosts historical and paranormal tours. Their coexistence makes the building a useful record of how a historic site acquires a second life in local ghost lore.',
    timeline:'', sources:[['West Virginia Department of Tourism · Former Weston State Hospital','https://wvtourism.com/company/trans-allegheny-lunatic-asylum-formerly-weston-state-hospital/']]
  },
  {
    key:'spence-field', title:'The Spence Field search', category:'disappearances', grade:'documented',
    location:'Spence Field, Great Smoky Mountains', point:null,
    summary:'Dennis Martin disappeared during a family outing at Spence Field. The National Park Service released a redacted chronological account describing the search, its participants and the terrain.',
    timeline:'1969-06-14 | Dennis Martin is last seen in the Spence Field area.\n1969-09-10 | The park issues a release announcing the end of the organized search.',
    sources:[['National Park Service · Redacted search chronology (PDF)','https://www.nps.gov/aboutus/foia/upload/1969_GRSM_DennisMartin_dissapearance_REDACTED.pdf'],['National Park Service · Cold cases',npsCases]]
  },
  {
    key:'engine-house', title:'The Harpers Ferry engine house', category:'history', grade:'documented',
    location:'Harpers Ferry, WV', point:[39.32,-77.73],
    summary:'A federal armory report describes the brick engine house built in 1848. It became known as John Brown’s Fort after the 1859 raid. The building visitors see today stands a short distance from its original foundation.',
    timeline:'1848 | The armory records completion of the engine house.\n1859-10-18 | Brown is captured in the building.\n1968 | The National Park Service returns the structure to Lower Town.',
    sources:[['National Park Service · John Brown’s Fort','https://www.nps.gov/places/john-brown-s-fort.htm']]
  },
  {
    key:'brown-mountain', title:'The Brown Mountain lights', category:'unexplained', grade:'reported',
    location:'Brown Mountain, NC', point:null, art:'blue-ridge',
    summary:'The Park Service describes accounts of lights seen around Brown Mountain from the Blue Ridge Parkway. It also notes ordinary explanations, including distant vehicle headlights. The archive records the reports and their context.',
    timeline:'1910 | The park traces reports of lights in the area to at least this year.',
    sources:[['National Park Service · Lost Cove Cliffs Overlook','https://www.nps.gov/places/lost-cove-cliffs-overlook.htm']]
  },
  {
    key:'kentucky-discs', title:'Eastern Kentucky field recordings', category:'media', grade:'documented',
    location:'Eastern Kentucky', point:null,
    summary:'In the autumn of 1937, Alan and Elizabeth Lomax recorded songs, stories and instrumental music on Presto discs in eastern Kentucky. The American Folklife Center catalogs the recordings under AFC 1937/001.',
    timeline:'1937-09 | The eastern Kentucky recording trip begins.\n1937-10 | Mary Young records The Cherry Tree Carol in Hazard, Perry County.',
    sources:[['Library of Congress · American Folklife Center, Kentucky collections','https://guides.loc.gov/kentucky-folklife'],['Listen · Mary Young, The Cherry Tree Carol (part 2), AFS 1549B','https://lomaxky.omeka.net/items/show/1787']]
  },
  {
    key:'andrews-bald', title:'The Andrews Bald trail case', category:'unsolved', grade:'documented',
    location:'Great Smoky Mountains National Park', point:null,
    summary:'Teresa “Trenny” Gibson disappeared during a school hike in Great Smoky Mountains National Park. The National Park Service cold-case register identifies the route and date of her last known sighting.',
    timeline:'1976-10-08 | Gibson is last seen on the return hike from Andrews Bald.',
    sources:[['National Park Service · Investigative Services cold cases',npsCases]]
  }
];
export const referenceFiles = references.map(({key, point, sources, ...record}) => ({
  ...record, id:'ref-'+key, status:'published', point:point && {lat:point[0], lon:point[1]},
  sources:sources.map(([label,url]) => ({label,url}))
}));
