import {useEffect,useRef} from 'react';
import {displayDate,parseDisplayDate,validIsoDate} from '../lib/date-input';

export default function DateField({value,onChange,disabled=false}:{value:string;onChange:(value:string)=>void;disabled?:boolean}){
 const text=useRef<HTMLInputElement>(null),picker=useRef<HTMLInputElement>(null);
 useEffect(()=>{text.current?.setCustomValidity(!value||validIsoDate(value)?'':'Enter a valid date in DD.MM.YYYY format.');},[value]);
 return <div className="date-field">
  <input ref={text} id="memory-date" className="field-input" type="text" lang="en" dir="ltr" inputMode="numeric" autoComplete="off" placeholder="DD.MM.YYYY" value={displayDate(value)} onChange={event=>{const raw=event.target.value;onChange(parseDisplayDate(raw)??raw);}} disabled={disabled} aria-describedby="memory-date-format"/>
  <span id="memory-date-format" className="sr-only">Optional date. Day, month, year: DD.MM.YYYY.</span>
  <button className="date-picker-button" type="button" aria-label="Choose a date" disabled={disabled} onClick={()=>{try{picker.current?.showPicker();}catch{text.current?.focus();}}}>
   <svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M5 5h14a1 1 0 0 1 1 1v14H4V6a1 1 0 0 1 1-1Zm-1 5h16M8 3v4m8-4v4"/></svg>
  </button>
  <input ref={picker} className="native-date-picker" type="date" lang="en" tabIndex={-1} aria-hidden="true" value={validIsoDate(value)?value:''} onChange={event=>onChange(event.target.value)} disabled={disabled}/>
 </div>;
}
