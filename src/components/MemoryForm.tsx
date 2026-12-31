import Icon from './Icon';
import {useEffect, useRef, useState, type ReactNode} from 'react';
import type {City, Country, Memory, MemoryInput} from '../types';
import {copy} from '../content';
import DateField from './DateField';

export function Modal({children,onClose,label,className=''}:{children:ReactNode;onClose:()=>void;label:string;className?:string}){
  const ref=useRef<HTMLDialogElement>(null);
  useEffect(()=>{const opener=document.activeElement as HTMLElement|null;ref.current?.showModal();return()=>{ref.current?.close();if(opener?.isConnected)opener.focus();};},[]);
  return <dialog ref={ref} className={`modal ${className}`} aria-label={label} onCancel={event=>{event.preventDefault();onClose();}}>{children}</dialog>;
}

export default function MemoryForm({city,country,memory,onClose,onSave}:{city:City;country?:Country;memory?:Memory;onClose:()=>void;onSave:(input:MemoryInput,version:number|null)=>Promise<void>}){
  const initial=useRef({date:memory?.date||'',person:memory?.person||'',music:memory?.music||'',note:memory?.note||''});
  const [fields,setFields]=useState(initial.current),[busy,setBusy]=useState(false),[error,setError]=useState('');
  const id=useRef(memory?.id||crypto.randomUUID());
  const noteCount=Array.from(fields.note).length;
  const dirty=JSON.stringify(initial.current)!==JSON.stringify(fields);
  function close(){if(busy)return;if(dirty&&!window.confirm('Leave this dot? Your unsaved changes will be lost.'))return;onClose();}
  function field(name:keyof typeof fields,value:string){setFields(old=>({...old,[name]:value}));setError('');}
  async function submit(event:React.FormEvent<HTMLFormElement>){
    event.preventDefault();setError('');
    const values={date:fields.date||null,person:fields.person.trim()||null,music:fields.music.trim()||null,note:fields.note.trim()||null};
    if(!values.date&&!values.person&&!values.music&&!values.note){setError('Add a date, a person, music, or a little story first.');return;}
    if(Array.from(values.person||'').length>120){setError('Names can be up to 120 characters.');return;}
    if(Array.from(values.music||'').length>200){setError('Music can be up to 200 characters.');return;}
    if(Array.from(values.note||'').length>200){setError('Your little story can be up to 200 characters.');return;}
    if(!event.currentTarget.checkValidity()){event.currentTarget.reportValidity();return;}
    setBusy(true);
    try{await onSave({id:id.current,cityId:city.id,...values},memory?.version??null);onClose();}
    catch(e){setError(e instanceof Error?e.message:copy.saveError);}
    finally{setBusy(false);}
  }
  return <Modal onClose={close} label={memory?'Edit this dot':copy.formTitle} className="memory-modal"><form onSubmit={submit} noValidate>
    <div className="modal-top"><span className="eyebrow">{memory?'A moment worth keeping':'A new little story'}</span><button type="button" className="icon-button" onClick={close} disabled={busy} aria-label="Close memory"><Icon name="close"/></button></div>
    <h2 id="memory-form-title">{memory?'Edit this dot':copy.formTitle}</h2>
    <label className="field-label" htmlFor="memory-place">{copy.where}</label>
    <input id="memory-place" className="field-input place-input" readOnly value={`${city.name}, ${country?.name||city.countryId}`} placeholder={copy.wherePlaceholder}/>
    <label className="field-label" htmlFor="memory-date">{copy.when}<span>Optional</span></label>
    <DateField value={fields.date} onChange={value=>field('date',value)} disabled={busy}/>
    <label className="field-label" htmlFor="memory-person">{copy.people}<span>Optional</span></label>
    <input id="memory-person" className="field-input" value={fields.person} onChange={e=>field('person',e.target.value)} placeholder={copy.peoplePlaceholder} disabled={busy}/>
    <div className="note-label"><label className="field-label" htmlFor="memory-note">{copy.note}</label><span className={noteCount>200?'error-text':''}>{noteCount} / 200</span></div>
    <textarea id="memory-note" className="field-input" rows={3} value={fields.note} onChange={e=>field('note',e.target.value)} placeholder={copy.notePlaceholder} disabled={busy} aria-invalid={noteCount>200}/>
    <label className="field-label" htmlFor="memory-music">{copy.music}<span>Optional</span></label>
    <input id="memory-music" className="field-input" value={fields.music} onChange={e=>field('music',e.target.value)} placeholder={copy.musicPlaceholder} disabled={busy}/>
    {error&&<p className="form-error" role="alert">{error}</p>}
    <p className="form-help"><span aria-hidden="true"><Icon name="star"/></span> One dot. A little piece of your world.</p>
    <button className="primary-button save-dot" type="submit" disabled={busy}>{busy?'Saving…':copy.save}<span aria-hidden="true"><Icon name="arrow-up-right"/></span></button>
  </form></Modal>;
}
