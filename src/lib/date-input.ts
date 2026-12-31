export function validIsoDate(value:string):boolean{
 if(!/^\d{4}-\d{2}-\d{2}$/.test(value))return false;
 const date=new Date(`${value}T12:00:00Z`);
 return !Number.isNaN(date.valueOf())&&date.toISOString().slice(0,10)===value;
}
export function displayDate(value:string):string{
 return validIsoDate(value)?value.split('-').reverse().join('.'):value;
}
export function parseDisplayDate(value:string):string|null{
 if(!value)return '';
 if(validIsoDate(value))return value;
 if(!/^\d{2}\.\d{2}\.\d{4}$/.test(value))return null;
 const iso=value.split('.').reverse().join('-');
 return validIsoDate(iso)?iso:null;
}
