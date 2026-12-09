import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
const profileUri='https://twcore.mohw.gov.tw/ig/twcore/StructureDefinition/Observation-bloodPressure-twcore';
const version='1.0.0', loinc='http://loinc.org', ucum='http://unitsofmeasure.org', unit='mm[Hg]';
const panel='85354-9', parts=['8480-6','8462-4'];
const local=(name)=>JSON.parse(readFileSync(new URL(name,import.meta.url),'utf8'));
const uses=(concept,code)=>concept?.coding?.some?.(c=>c?.system===loinc&&c?.code===code)===true;

function check(o){
  const issues=[];
  if(o?.resourceType!=='Observation'||!o.meta?.profile?.includes(profileUri))issues.push('expected TW Core BP Observation');
  if(!uses(o?.code,panel))issues.push('expected LOINC '+panel);
  const components=Array.isArray(o?.component)?o.component:[];
  for(const code of parts){
    const matches=components.filter(x=>uses(x?.code,code));
    if(matches.length!==1){issues.push('expected exactly one LOINC '+code+', found '+matches.length);continue;}
    const value=matches[0].valueQuantity;
    if(value&&(value.system!==ucum||value.code!==unit))issues.push('expected UCUM '+unit+' for '+code);
  }
  return issues;
}

const valid=local('complete.json'), incomplete=local('missing-diastolic.json');
assert.deepEqual(check(valid),[]);
assert.deepEqual(check(incomplete),['expected exactly one LOINC 8462-4, found 0']);
console.log('PASS complete.json');
console.log('EXPECTED REJECTION missing-diastolic.json: '+check(incomplete).join('; '));

if(process.argv[2]){
  const upstream=JSON.parse(readFileSync(process.argv[2],'utf8'));
  assert.equal(upstream.url,profileUri);
  assert.equal(upstream.version,version);
  const e=new Map(upstream.snapshot.element.map(x=>[x.id,x]));
  assert.equal(e.get('Observation.component').min,2);
  for(const [slice,sub,code] of [['SystolicBP','SBPCode',parts[0]],['DiastolicBP','DBPCode',parts[1]]]){
    const s='Observation.component:'+slice;
    assert.deepEqual([e.get(s).min,e.get(s).max],[1,'1']);
    assert.equal(e.get(s+'.code.coding:'+sub+'.system').fixedUri,loinc);
    assert.equal(e.get(s+'.code.coding:'+sub+'.code').fixedCode,code);
    assert.equal(e.get(s+'.value[x].system').fixedUri,ucum);
    assert.equal(e.get(s+'.value[x].code').fixedCode,unit);
  }
  assert.equal(e.get('Observation.code.coding:BPCode.code').fixedCode,panel);
  console.log('PASS selected constraints match TW Core '+version);
}
