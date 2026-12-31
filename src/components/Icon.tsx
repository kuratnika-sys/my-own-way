type IconName='arrow-up-right'|'arrow-down'|'arrow-left'|'plus'|'minus'|'close'|'check'|'star'|'globe'|'pin'|'search'|'user';
const paths:Record<IconName,string>={
 'arrow-up-right':'M5 19 19 5M6 5h13v13',
 'arrow-down':'M12 3v17m-7-7 7 7 7-7',
 'arrow-left':'M20 12H4m7-7-7 7 7 7',
 plus:'M12 4v16M4 12h16',minus:'M4 12h16',close:'m5 5 14 14M19 5 5 19',
 check:'m4 12 5 5L20 6',star:'m12 2 2.5 7.5H22l-6 4.6 2.3 7.4-6.3-4.5-6.3 4.5L8 14.1 2 9.5h7.5Z',
 globe:'M3 12h18M12 3c-6 5-6 13 0 18 6-5 6-13 0-18',
 pin:'M19 10c0 5-7 11-7 11S5 15 5 10a7 7 0 1 1 14 0Zm-4 0a3 3 0 1 0-6 0 3 3 0 0 0 6 0',
 search:'m16.5 16.5 4 4',user:'M4 21v-2a8 8 0 0 1 16 0v2M16 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0',
};
export default function Icon({name}:{name:IconName}){
 return <svg className={`ui-icon ui-icon-${name}`} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true" focusable="false">
  {name==='globe'&&<circle cx="12" cy="12" r="9"/>}
  {name==='search'&&<circle cx="10.5" cy="10.5" r="7"/>}
  <path d={paths[name]}/>
 </svg>;
}
