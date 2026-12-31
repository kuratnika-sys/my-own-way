import Icon from './Icon';
import {useState} from 'react';
import {Modal} from './MemoryForm';

export interface Confirmation {title:string;description:string;confirmLabel:string;cancelLabel?:string;danger?:boolean;action:()=>Promise<void>|void}
export default function ConfirmDialog({confirmation,onClose}:{confirmation:Confirmation;onClose:()=>void}){
  const [busy,setBusy]=useState(false),[error,setError]=useState('');
  async function confirm(){setBusy(true);try{await confirmation.action();onClose();}catch(e){setError(e instanceof Error?e.message:'Something went wrong. Try again.');}finally{setBusy(false);}}
  return <Modal onClose={()=>{if(!busy)onClose();}} label={confirmation.title} className="confirm-modal"><div className="modal-top"><span className="eyebrow">A quick check</span><button type="button" className="icon-button" onClick={onClose} disabled={busy} aria-label="Close confirmation"><Icon name="close"/></button></div><h2>{confirmation.title}</h2><p className="modal-description">{confirmation.description}</p>{error&&<p className="form-error" role="alert">{error}</p>}<div className="confirm-actions"><button className="secondary-button" onClick={onClose} disabled={busy}>{confirmation.cancelLabel||'Cancel'}</button><button className={confirmation.danger?'danger-button':'primary-button'} onClick={confirm} disabled={busy}>{busy?'Please wait…':confirmation.confirmLabel}</button></div></Modal>;
}
