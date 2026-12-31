const art=(name:string)=>`${import.meta.env.BASE_URL}artwork/${name}.svg`;

export default function GlobeArtwork({visible}:{visible:boolean}){
 return <div className="globe-artwork" aria-hidden="true" hidden={!visible}>
  <img className="globe-doodle doodle-moon" src={art('moon')} alt="" draggable={false}/>
  <img className="globe-doodle doodle-sun" src={art('sun')} alt="" draggable={false}/>
  <img className="globe-doodle doodle-star-one" src={art('star')} alt="" draggable={false}/>
  <img className="globe-doodle doodle-star-two" src={art('star-small')} alt="" draggable={false}/>
  <img className="globe-doodle doodle-star-three" src={art('star-tiny')} alt="" draggable={false}/>
  <img className="globe-doodle doodle-cloud-one" src={art('cloud')} alt="" draggable={false}/>
  <img className="globe-doodle doodle-cloud-two" src={art('cloud-flat')} alt="" draggable={false}/>
 </div>;
}
