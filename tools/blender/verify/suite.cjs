#!/usr/bin/env node
const fs=require('node:fs'),path=require('node:path');
const {spawnSync}=require('node:child_process');

function select(args){
  const options={model:'all',quality:'all',seed:'12345'};
  for(let i=0;i<args.length;i++){
    const arg=args[i];
    if(!['--model','--quality','--seed','--out','--baseline'].includes(arg))throw new Error('未知參數 '+arg);
    if(!args[i+1]||args[i+1].startsWith('--'))throw new Error(arg+' 缺少值');
    options[arg.slice(2)]=args[++i];
  }
  if(!['all','original','inkhat','v2','v3','baked'].includes(options.model))throw new Error('model 必須是 all/original/inkhat/v2/v3/baked');
  if(!['all','normal','low'].includes(options.quality))throw new Error('quality 必須是 all/normal/low');
  const seed=Number(options.seed);
  if(!Number.isInteger(seed)||seed<0||seed>0xffffffff)throw new Error('seed 必須是 uint32');
  const models=options.model==='all'?['original','inkhat']:[options.model];
  const qualities=options.quality==='all'?['normal','low']:[options.quality];
  const cases=models.flatMap(model=>qualities.map(quality=>({model,quality})));
  if(options.baseline&&cases.length!==1)throw new Error('--baseline 必須同時指定單一 --model 與 --quality，避免混用基準');
  return {options,cases};
}

function accepted(result,exitCode){
  return exitCode===0&&result?.status==='passed'&&result.errors?.length===0&&
    result.checks?.length>0&&result.checks.every(c=>c.pass)&&
    result.captures?.length===28&&new Set(result.captures.map(c=>c.name)).size===28&&
    result.captures.every(c=>c.changedPixels===0);
}

function main(){
  const {options,cases}=select(process.argv.slice(2));
  const runId=new Date().toISOString().replace(/[:.]/g,'-');
  const out=path.resolve(options.out||path.join(__dirname,'out',runId+'-suite'));
  if(fs.existsSync(out))throw new Error('輸出路徑已存在，請使用新路徑：'+out);
  fs.mkdirSync(path.dirname(out),{recursive:true});fs.mkdirSync(out);
  const report={schema:1,runId,status:'running',shading:'standard',cases:[]};
  for(const {model,quality} of cases){
    const name=model+'-'+quality,dir=path.join(out,name);
    const args=[path.join(__dirname,'verify.cjs'),'--model',model,'--quality',quality,'--seed',options.seed,'--out',dir];
    if(options.baseline)args.push('--baseline',path.resolve(options.baseline));
    const child=spawnSync(process.execPath,args,{stdio:'inherit'});
    let result,error=child.error?.message;
    try{result=JSON.parse(fs.readFileSync(path.join(dir,'report.json')));}catch(e){error=e.message;}
    const pass=accepted(result,child.status);
    report.cases.push({model,quality,pass,status:result?.status??'missing-report',exitCode:child.status,
      captures:result?.captures?.length??0,changedPixels:result?.captures?.length===28&&
        result.captures.every(c=>Number.isInteger(c.changedPixels))?result.captures.reduce((n,c)=>n+c.changedPixels,0):null,
      score:result?.score,report:name+'/report.md',json:name+'/report.json',...(error?{error}:{})});
  }
  report.status=report.cases.every(c=>c.pass)?'passed':'failed';
  fs.writeFileSync(path.join(out,'report.json'),JSON.stringify(report,null,2)+'\n');
  fs.writeFileSync(path.join(out,'report.md'),'# 刺客雙模型畫面回歸\n\n狀態：**'+report.status+'**；standard 打光；差異門檻 0 px。\n\n'+
    '| 模型 | 畫質 | 狀態 | 幀數 | 差異像素 | 證據 |\n|---|---|---|---:|---:|---|\n'+
    report.cases.map(c=>`| ${c.model} | ${c.quality} | ${c.pass?'passed':'failed ('+c.status+')'} | ${c.captures} | ${c.changedPixels??'未完成'} | [報告](${c.report}) / [JSON](${c.json}) |`).join('\n')+
    '\n\n每個組合開全新 Chromium；全部 28 幀、所有功能檢查及精確像素比對通過才計為通過，skipped 不算通過。\n');
  console.log(`suite ${report.status}: ${report.cases.filter(c=>c.pass).length}/${cases.length} cases (${out})`);
  if(report.status!=='passed')process.exitCode=1;
}
if(require.main===module){try{main();}catch(e){console.error(e.message);process.exitCode=1;}}
module.exports={select,accepted};
