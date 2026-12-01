import {createServer} from "node:http";
import {createReadStream,existsSync} from "node:fs";
import {mkdir,readFile,rm} from "node:fs/promises";
import {spawn} from "node:child_process";
import {createHash} from "node:crypto";
import {extname,join,resolve,sep} from "node:path";

const [previousRootArg,candidateRootArg,profileArg]=process.argv.slice(2);
if(!previousRootArg||!candidateRootArg||!profileArg)
  throw Error("Usage: node theia-persistent-profile-upgrade.mjs <previous-pages-root> <candidate-pages-root> <isolated-profile>");

const previousRoot=resolve(previousRootArg);
const candidateRoot=resolve(candidateRootArg);
const profile=resolve(profileArg);
const basePath=(process.env.THEIA_UPGRADE_BASE_PATH||"/ca-skill-studio-demo").replace(/\/+$/,"");
const port=Number(process.env.THEIA_UPGRADE_PORT||4173);
const origin="http://127.0.0.1:"+port;
const url=origin+basePath+"/";
const expectedPrevious=process.env.THEIA_EXPECTED_PREVIOUS_SHA??"";
const expectedCandidate=process.env.THEIA_EXPECTED_CANDIDATE_SHA??"";
const expectedPreviousRunId=process.env.THEIA_EXPECTED_PREVIOUS_RUN_ID??"";
const expectedCandidateRunId=process.env.THEIA_EXPECTED_CANDIDATE_RUN_ID??"";
const smokeScript=resolve("experiments/ide-host/scripts/theia-browser-smoke.mjs");

const readBuildInfo=async(root,label)=>{
  const file=join(root,"build-info.json");
  if(!existsSync(file))throw Error(label+" Pages artifact is missing build-info.json: "+file);
  const info=JSON.parse(await readFile(file,"utf8"));
  if(info.schemaVersion!==2||! /^[0-9a-f]{40}$/.test(info.sourceSha??"")||
     info.workflowSha!==info.sourceSha||!info.workflowRunId)
    throw Error(label+" Pages artifact has invalid exact-source identity: "+JSON.stringify(info));
  return info;
};
const previousInfo=await readBuildInfo(previousRoot,"previous");
const candidateInfo=await readBuildInfo(candidateRoot,"candidate");
if(expectedPrevious&&previousInfo.sourceSha!==expectedPrevious)
  throw Error("Previous deployed source SHA mismatch: expected "+expectedPrevious+
    " but artifact records "+previousInfo.sourceSha);
if(expectedCandidate&&candidateInfo.sourceSha!==expectedCandidate)
  throw Error("Candidate source SHA mismatch: expected "+expectedCandidate+
    " but artifact records "+candidateInfo.sourceSha);
if(expectedPreviousRunId&&String(previousInfo.workflowRunId)!==String(expectedPreviousRunId))
  throw Error("Downloaded previous artifact workflow run mismatch: expected "+expectedPreviousRunId+
    " but artifact records "+previousInfo.workflowRunId);
if(expectedCandidateRunId&&String(candidateInfo.workflowRunId)!==String(expectedCandidateRunId))
  throw Error("Downloaded candidate artifact workflow run mismatch: expected "+expectedCandidateRunId+
    " but artifact records "+candidateInfo.workflowRunId);
if(previousInfo.sourceSha===candidateInfo.sourceSha)
  throw Error("Persistent-profile upgrade must compare two distinct artifact source SHAs");
if(!existsSync(smokeScript))throw Error("Theia Chromium smoke script is missing: "+smokeScript);
if(existsSync(profile))
  throw Error("Refusing to reuse a pre-existing browser profile; CI must create an isolated profile: "+profile);
await mkdir(profile,{recursive:true});
const profileIdentity=createHash("sha256").update(profile).digest("hex").slice(0,16);

console.log("STUDIO_PERSISTENT_PROFILE_UPGRADE_BASELINE",JSON.stringify({
  previousArtifactSha:previousInfo.sourceSha,
  previousWorkflowRunId:previousInfo.workflowRunId,
  expectedPreviousWorkflowRunId:expectedPreviousRunId||null,
  candidateArtifactSha:candidateInfo.sourceSha,
  candidateWorkflowRunId:candidateInfo.workflowRunId,
  expectedCandidateWorkflowRunId:expectedCandidateRunId||null,
  origin,basePath,url,profileIdentity,
  profileCreatedByTest:true,
  profileReusedAcrossPhases:true
}));

const contentTypes={".html":"text/html",".js":"text/javascript",".mjs":"text/javascript",
  ".css":"text/css",".json":"application/json",".svg":"image/svg+xml",
  ".wasm":"application/wasm",".ttf":"font/ttf",".woff":"font/woff",
  ".woff2":"font/woff2",".png":"image/png",".ico":"image/x-icon",
  ".map":"application/json",".webmanifest":"application/manifest+json"};
let activeRoot=previousRoot;
let activeInfo=previousInfo;
const server=createServer((req,res)=>{
  let pathname;
  try{pathname=decodeURIComponent(new URL(req.url,origin).pathname);}
  catch{res.writeHead(400).end();return;}
  if(pathname===basePath)pathname+="/";
  if(!pathname.startsWith(basePath+"/")){
    res.writeHead(404,{"Cache-Control":"no-store"}).end();return;
  }
  let relative=pathname.slice(basePath.length);
  if(relative.endsWith("/"))relative+="index.html";
  const file=resolve(activeRoot,"."+relative);
  if(file!==activeRoot&&!file.startsWith(activeRoot+sep)){
    res.writeHead(403,{"Cache-Control":"no-store"}).end();return;
  }
  const stream=createReadStream(file);
  stream.on("error",()=>{
    if(!res.headersSent)res.writeHead(404,{"Cache-Control":"no-store",
      "X-Skill-Studio-Source-SHA":activeInfo.sourceSha});
    res.end();
  });
  stream.on("open",()=>{
    res.writeHead(200,{"Content-Type":contentTypes[extname(file)]||
      "application/octet-stream","Cache-Control":"no-store",
      "X-Skill-Studio-Source-SHA":activeInfo.sourceSha});
    stream.pipe(res);
  });
});
await new Promise((ok,fail)=>{
  server.once("error",fail);
  server.listen(port,"127.0.0.1",ok);
});
const probeActiveArtifact=async(info,label)=>{
  const response=await fetch(url+"build-info.json",{cache:"no-store"});
  if(!response.ok)throw Error(label+" same-origin artifact route returned HTTP "+response.status);
  const served=await response.json();
  if(served.sourceSha!==info.sourceSha||
     response.headers.get("x-skill-studio-source-sha")!==info.sourceSha)
    throw Error(label+" server did not switch to the expected Pages artifact");
};
const parseMarker=(output,prefix,label)=>{
  const line=output.split(/\r?\n/).find(item=>item.startsWith(prefix));
  if(!line)throw Error(label+" did not emit required evidence marker "+prefix);
  try{return JSON.parse(line.slice(prefix.length));}
  catch(error){throw Error(label+" emitted malformed "+prefix+" evidence: "+String(error));}
};
const runSmoke=async(label,info,{expectRestored=false}={})=>{
  const env={
    ...process.env,
    THEIA_URL:url,
    THEIA_BASE_PATH:basePath,
    THEIA_CHROME_PROFILE:profile,
    THEIA_EXPECT_RESTORED_PROFILE:expectRestored?"1":"0",
    THEIA_REQUIRE_PACKAGE_EXPLORER_VISIBLE:expectRestored?"1":"0",
    THEIA_EXPECT_NATIVE_AI_SIDEBAR:expectRestored?"1":"0",
    // Both the deployed baseline and its successor use the native sidebar.
    THEIA_EXPECT_NO_AI_CHAT_LAUNCHER:"1",
    THEIA_SKIP_BACKEND_ONLY_AI_AUTHORING_ACCEPTANCE:"1",
    THEIA_CLEAN_CHROME_PROFILE:"0",
    THEIA_REQUIRE_WEBVIEW:"1",
    THEIA_REQUIRE_BROWSER_LSP:"1",
    THEIA_REQUIRE_COMPILER_WORKER:"1",
    THEIA_ACCEPTANCE_FIXTURES:"1",
    THEIA_FAILURE_SCREENSHOT:join(profile,label+"-failure.png")
  };
  console.log("STUDIO_PERSISTENT_PROFILE_UPGRADE_PHASE",JSON.stringify({
    phase:label,artifactSha:info.sourceSha,profileIdentity,url,expectRestored
  }));
  const child=spawn(process.execPath,[smokeScript],{
    cwd:process.cwd(),env,stdio:["ignore","pipe","pipe"]
  });
  let stdout="",stderr="",stdoutPending="";
  const evidencePrefixes=[
    "STUDIO_CHROMIUM_PROFILE ",
    "STUDIO_ACTIVATION_DIAGNOSTICS_CHROMIUM ",
    "STUDIO_CHROMIUM_OPFS_ROOT ",
    "STUDIO_PERSISTENT_PROFILE_UPGRADE_OPFS ",
    "STUDIO_PERSISTENT_PROFILE_UPGRADE_RESTORED "
  ];
  const requiredMarkers=[
    "STUDIO_NATIVE_SKILL_CHAT_SIDEBAR_NO_DUPLICATE_LAUNCHER_CHROMIUM_PASS",
    "STUDIO_WELCOME_REOPEN_CHROMIUM",
    "STUDIO_PERSISTED_WORKSPACE_RELOAD_PASS",
    "STUDIO_BACKEND_ONLY_AI_AUTHORING_ACCEPTANCE_SKIPPED_STATIC_PAGES",
    "STUDIO_DEFAULT_CA_SL_PROCEDURE_READY_CHROMIUM",
    ...(expectRestored?[
      "STUDIO_PERSISTED_PACKAGE_EXPLORER_VISIBLE_CHROMIUM",
      "STUDIO_SINGLE_WORKSPACE_AI_SIDEBAR_CHROMIUM_PASS",
      "STUDIO_NATIVE_SOURCE_REVIEW_TAB_DIRTY_BUFFER_CHROMIUM_PASS"
    ]:[])
  ];
  const evidenceLines=[];
  const seenMarkers=new Set();
  const consumeStdoutLine=line=>{
    for(const prefix of evidencePrefixes)if(line.startsWith(prefix))evidenceLines.push(line);
    for(const marker of requiredMarkers)if(line.includes(marker))seenMarkers.add(marker);
  };
  child.stdout.on("data",chunk=>{
    const value=chunk.toString();
    stdout=(stdout+value).slice(-120000);
    const parts=(stdoutPending+value).split(/\r?\n/);
    stdoutPending=parts.pop()??"";
    for(const line of parts)consumeStdoutLine(line);
    process.stdout.write(value);
  });
  child.stderr.on("data",chunk=>{
    const value=chunk.toString();
    stderr=(stderr+value).slice(-40000);
    process.stderr.write(value);
  });
  const exit=await new Promise((resolveExit,reject)=>{
    child.once("error",reject);
    child.once("exit",(code,signal)=>resolveExit({code,signal}));
  });
  if(stdoutPending)consumeStdoutLine(stdoutPending);
  const evidenceOutput=evidenceLines.join("\n");
  if(exit.code!==0)
    throw Error(label+" Chromium smoke failed: "+JSON.stringify(exit)+
      "\n"+stderr.slice(-12000));
  for(const marker of requiredMarkers)if(!seenMarkers.has(marker))
    throw Error(label+" did not emit required evidence marker "+marker);
  const profileMarker=parseMarker(evidenceOutput,"STUDIO_CHROMIUM_PROFILE ","profile");
  if(profileMarker.profileIdentity!==profileIdentity||profileMarker.cleanup!==false)
    throw Error(label+" did not reuse and preserve the exact test profile: "+
      JSON.stringify(profileMarker));
  const activation=parseMarker(evidenceOutput,"STUDIO_ACTIVATION_DIAGNOSTICS_CHROMIUM ",
    label+" activation diagnostics");
  if(activation.buildId!==info.sourceSha)
    throw Error(label+" loaded extension build "+activation.buildId+
      " instead of artifact "+info.sourceSha);
  const opfs=parseMarker(evidenceOutput,"STUDIO_CHROMIUM_OPFS_ROOT ",label+" OPFS root");
  if(!Array.isArray(opfs.opfsRootEntries)||opfs.opfsError!==null||
     !opfs.opfsRootEntries.some(entry=>entry.name===".theia"&&entry.kind==="directory"))
    throw Error(label+" did not expose the persisted Theia OPFS root: "+JSON.stringify(opfs));
  if(!seenMarkers.has("STUDIO_WELCOME_REOPEN_CHROMIUM"))
    throw Error(label+" did not prove Welcome can be reopened");
  if(!seenMarkers.has("STUDIO_PERSISTED_WORKSPACE_RELOAD_PASS"))
    throw Error(label+" did not pass same-profile workspace reload");
  if(expectRestored){
    const restored=parseMarker(evidenceOutput,"STUDIO_PERSISTENT_PROFILE_UPGRADE_RESTORED ",
      "candidate restored-workspace");
    if(restored.buildId!==info.sourceSha||restored.importActionInvoked!==false||
       restored.replacementConfirmationInvoked!==false||
       restored.lockedDependencyCount!==3||
       JSON.stringify(restored.lockedDependencyIds??[])!==
         JSON.stringify(["ca-client","ca-context","mas"])||
       restored.packageInventory?.length!==3)
      throw Error("Candidate did not preserve the previous workspace without re-import: "+
        JSON.stringify(restored));
  }
  return {activation,opfs,stdout};
};

let completed=false;
try{
  await probeActiveArtifact(previousInfo,"previous");
  const previous=await runSmoke("previous-deployed-artifact",previousInfo);
  activeRoot=candidateRoot;
  activeInfo=candidateInfo;
  await probeActiveArtifact(candidateInfo,"candidate");
  const candidate=await runSmoke("candidate-artifact",candidateInfo,{expectRestored:true});
  if(previous.opfs.workspaceRoot!==candidate.opfs.workspaceRoot)
    throw Error("Workspace storage root changed across the deployed artifact upgrade: "+
      JSON.stringify({previous:previous.opfs.workspaceRoot,candidate:candidate.opfs.workspaceRoot}));
  console.log("STUDIO_PERSISTENT_PROFILE_UPGRADE_PASS",JSON.stringify({
    previousArtifactSha:previousInfo.sourceSha,
    previousWorkflowRunId:previousInfo.workflowRunId,
    candidateArtifactSha:candidateInfo.sourceSha,
    candidateWorkflowRunId:candidateInfo.workflowRunId,
    previousBuildId:previous.activation.buildId,
    candidateBuildId:candidate.activation.buildId,
    sameOrigin:url,
    basePath,
    profileIdentity,
    previousWorkspaceRoot:previous.opfs.workspaceRoot,
    candidateWorkspaceRoot:candidate.opfs.workspaceRoot,
    previousOpfsRootEntries:previous.opfs.opfsRootEntries,
    candidateOpfsRootEntries:candidate.opfs.opfsRootEntries,
    restoredPackages:candidate.activation.packageInventory?.packages?.map(item=>item.name)??[],
    sameProfile:true,
    storageReset:false,
    automaticMigration:false,
    unconfirmedExampleReplacement:false
  }));
  completed=true;
}finally{
  server.closeAllConnections();
  await new Promise(ok=>server.close(ok));
  if(completed)await rm(profile,{recursive:true,force:true,maxRetries:4,retryDelay:200});
  else console.error("STUDIO_PERSISTENT_PROFILE_UPGRADE_PROFILE_PRESERVED",JSON.stringify({
    profileIdentity,profile,reason:"acceptance failed; retain the CI-only profile for diagnosis"
  }));
}
