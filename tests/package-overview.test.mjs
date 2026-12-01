import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {buildPackageInventory,packageFileCommand,packageScanRoots,registerPackageOverview}
  from '../experiments/ide-host/vscode/src/package-overview.mjs';

function uri(path) {
  return {
    path,
    toString(){return 'file://'+path;},
    with({path:next}){return uri(next);}
  };
}
const files=[
  '/workspace/skills/establish-pdu-session/SKILL.md',
  '/workspace/skills/establish-pdu-session/assurance/contract.yaml',
  '/workspace/skills/establish-pdu-session/assurance/procedure.yaml',
  '/workspace/skills/establish-pdu-session/assurance/predicates.yaml',
  '/workspace/skills/establish-pdu-session/schemas/request.schema.yaml',
  '/workspace/skills/establish-pdu-session/scripts/evaluate.py',
  '/workspace/skills/establish-pdu-session/references/3gpp.md',
  '/workspace/skills/establish-pdu-session/README.md',
  '/workspace/skills/establish-pdu-session-mas/SKILL.md',
  '/workspace/skills/establish-pdu-session-mas/assurance/procedure.yaml',
  '/workspace/skills/establish-pdu-session-mas/schemas/request.schema.yaml',
  '/workspace/skills/establish-pdu-session-mas/scripts/execute.py',
  '/workspace/skills/establish-pdu-session-mas/nested/SKILL.md',
  '/workspace/skills/establish-pdu-session-mas/nested/assurance/procedure.yaml',
  '/workspace/skills/establish-pdu-session-mas/nested/assurance/contract.yaml',
  '/workspace/skills/establish-pdu-session-mas/nested/assurance/predicates.yaml',
  '/workspace/skills/establish-pdu-session/node_modules/ignored/index.js',
  '/workspace/skills/establish-pdu-session/.git/config'
].map(uri);

test('C4 recovers the Skills/workspaces container from an open OPFS document without workspaceFolders',()=>{
  const active=uri('/workspace/workspaces/establish-pdu-session/assurance/procedure.yaml');
  const roots=packageScanRoots([], [{uri:active}]);
  assert.equal(roots.length,1);
  assert.equal(roots[0].path,'/workspace/workspaces');
  const sibling=uri('/workspace/skills/establish-pdu-session-mas/scripts/run.py');
  const siblingRoots=packageScanRoots([], [{uri:sibling}]);
  assert.equal(siblingRoots[0].path,'/workspace/skills');
});

test('C4 discovers multiple SKILL roots in one Workspace and groups real files',()=>{
  const dirty=new Set([
    '/workspace/skills/establish-pdu-session/scripts/evaluate.py',
    '/workspace/skills/establish-pdu-session-mas/assurance/procedure.yaml'
  ]);
  const inventory=buildPackageInventory(files,dirty);
  assert.equal(inventory.truncated,false);
  assert.equal(inventory.packages.length,3);
  const main=inventory.packages.find(p=>p.name==='establish-pdu-session');
  const mas=inventory.packages.find(p=>p.name==='establish-pdu-session-mas'&&
    p.rootPath.endsWith('/establish-pdu-session-mas'));
  const nested=inventory.packages.find(p=>p.rootPath.endsWith('/establish-pdu-session-mas/nested'));
  assert.ok(main&&mas&&nested);
  assert.equal(main.corePresent,3);
  assert.equal(main.incomplete,false);
  assert.equal(main.fileCount,8);
  assert.equal(main.dirtyCount,1);
  assert.deepEqual(main.groups.map(g=>g.key),
    ['definition','assurance','schemas','scripts','references','other']);
  assert.equal(main.groups.find(g=>g.key==='schemas').files[0].path,
    'schemas/request.schema.yaml');
  assert.equal(mas.corePresent,1);
  assert.equal(mas.incomplete,true);
  assert.equal(mas.dirtyCount,1);
  assert.deepEqual(mas.missingCore,
    ['assurance/contract.yaml','assurance/predicates.yaml']);
  assert.equal(nested.corePresent,3);
  assert.equal(nested.fileCount,4);
  assert.equal(main.files.some(f=>f.path.includes('node_modules')),false);
  assert.equal(main.files.some(f=>f.path.includes('.git')),false);
});

test('C4 keeps incomplete packages visible when only assurance markers exist',()=>{
  const inventory=buildPackageInventory([
    uri('/workspace/partial/assurance/contract.yaml'),
    uri('/workspace/partial/assurance/procedure.yaml')
  ]);
  assert.equal(inventory.packages.length,1);
  const pkg=inventory.packages[0];
  assert.equal(pkg.hasSkillMd,false);
  assert.equal(pkg.corePresent,2);
  assert.equal(pkg.incomplete,true);
  assert.ok(pkg.groups.find(g=>g.key==='definition').missing.includes('SKILL.md'));
  assert.ok(pkg.groups.find(g=>g.key==='assurance').missing.includes(
    'assurance/predicates.yaml'));
});

test('C4 uses current read-only Preview navigation commands and native Source for other files',()=>{
  const file=uri('/workspace/skill/schemas/request.schema.yaml');
  const procedure=packageFileCommand('assurance/procedure.yaml',file);
  const contract=packageFileCommand('assurance/contract.yaml',file);
  const predicates=packageFileCommand('assurance/predicates.yaml',file);
  const schema=packageFileCommand('schemas/request.schema.yaml',file);
  assert.equal(procedure.command,'skillStudio.openProcedure');
  assert.equal(procedure.title,'Open Procedure Preview');
  assert.equal(contract.command,'skillStudio.openContract');
  assert.equal(contract.title,'Open Contract Preview');
  assert.equal(predicates.command,'skillStudio.openPredicates');
  assert.equal(predicates.title,'Open Predicate Preview');
  assert.equal(schema.command,'skillStudio.openSchema');
  assert.equal(schema.title,'Open Schema Preview');
  assert.equal(packageFileCommand('scripts/evaluate.py',file).command,'vscode.open');
  assert.equal(packageFileCommand('references/3gpp.md',file).command,'vscode.open');
  assert.deepEqual(contract.arguments,[file]);
});

test('Theia command labels describe read-only Preview navigation in English and Chinese',()=>{
  const english=JSON.parse(readFileSync(new URL(
    '../experiments/ide-host/vscode/package.nls.json',import.meta.url),'utf8'));
  const chinese=JSON.parse(readFileSync(new URL(
    '../experiments/ide-host/vscode/package.nls.zh-cn.json',import.meta.url),'utf8'));
  for(const key of ['command.openProcedure','command.openContract',
    'command.openPredicates','command.openSchema']){
    assert.match(english[key],/Preview$/);
    assert.doesNotMatch(english[key],/Designer/);
    assert.match(chinese[key],/预览$/);
    assert.doesNotMatch(chinese[key],/设计器/);
  }
});

test('C4 reports bounded inventory instead of implying a complete scan',()=>{
  const result=buildPackageInventory(files,new Set(),true);
  assert.equal(result.truncated,true);
  assert.ok(result.scannedFiles>0);
});

test('Compiler project Package Overview scans only skills, never lib or output',async()=>{
  const inventoryFiles=[
    '/project/skills/alpha/SKILL.md',
    '/project/skills/alpha/assurance/contract.yaml',
    '/project/skills/alpha/assurance/procedure.yaml',
    '/project/skills/alpha/assurance/predicates.yaml',
    '/project/lib/tool/SKILL.md',
    '/project/lib/tool/assurance/contract.yaml',
    '/project/output/alpha/SKILL.md',
    '/project/output/alpha/assurance/procedure.yaml'
  ].map(uri);
  const commands=new Map();
  let patternUsed=null,scanBase=null;
  class Emitter {constructor(){this.event=()=>{};}fire(){}dispose(){}}
  class Item {constructor(label,collapsibleState){this.label=label;this.collapsibleState=collapsibleState;}}
  class RelativePattern {constructor(base,pattern){this.baseUri=base;this.pattern=pattern;}}
  const noop=()=>({dispose(){}});
  const vscode={
    Uri:{joinPath:(base,...parts)=>uri(base.path+'/'+parts.join('/'))},
    EventEmitter:Emitter,TreeItem:Item,RelativePattern,
    TreeItemCollapsibleState:{Collapsed:1,None:0},
    workspace:{
      workspaceFolders:[{uri:uri('/project'),name:'project'}],textDocuments:[],
      fs:{async stat(target){
        if(target.path==='/project/skills')return {type:2};
        throw Object.assign(Error('missing'),{code:'FileNotFound'});
      }},
      async findFiles(pattern){patternUsed=pattern.pattern;scanBase=pattern.baseUri.path;return inventoryFiles;},
      asRelativePath:target=>target.path.slice('/project/'.length),
      onDidChangeWorkspaceFolders:noop
    },
    window:{registerTreeDataProvider:()=>noop()},
    commands:{registerCommand:(id,fn)=>{commands.set(id,fn);return noop();}}
  };
  const context={subscriptions:[]};
  registerPackageOverview(vscode,context);
  const scan=await commands.get('skillStudio.refreshPackages')();
  assert.equal(patternUsed,'**/*');
  assert.equal(scanBase,'/project/skills');
  assert.deepEqual(scan.packages.map(pkg=>pkg.name),['alpha']);
  assert.equal(scan.packages[0].fileCount,4);
  assert.equal(scan.packages[0].corePresent,3);
});

test('restored Workspace startup opens the exact Package Explorer view and reveals Packages without stealing Source focus',async()=>{
  const commands=new Map(),revealed=[],events=[];
  let registered=0;
  class Emitter{constructor(){this.event=()=>{};}fire(){}dispose(){}}
  class Item{constructor(label,state){this.label=label;this.collapsibleState=state;}}
  class RelativePattern{constructor(base,pattern){this.baseUri=base;this.pattern=pattern;}}
  const noop=()=>({dispose(){}});
  const vscode={
    EventEmitter:Emitter,TreeItem:Item,RelativePattern,
    TreeItemCollapsibleState:{Collapsed:1,None:0},
    workspace:{
      workspaceFolders:[{uri:uri('/workspace/skills'),name:'skills'}],
      textDocuments:[],
      async findFiles(){return files;},
      asRelativePath:value=>value.path,
      onDidChangeWorkspaceFolders:noop
    },
    window:{createTreeView(id,{treeDataProvider}){
      registered++;
      assert.equal(id,'skillStudio.packages');
      assert.ok(treeDataProvider);
      return {async reveal(item,options){revealed.push({label:item.label,options});events.push('reveal:'+item.label);await treeDataProvider.getChildren({kind:'section',section:'skills'});},dispose(){}};
    }},
    commands:{
      registerCommand(id,fn){commands.set(id,fn);return noop();},
      async executeCommand(id){events.push(id);}
    }
  };
  const context={subscriptions:[]};
  const view=registerPackageOverview(vscode,context);
  assert.equal(registered,1);
  await view.refresh();
  assert.deepEqual(revealed.map(item=>item.label),[
    'establish-pdu-session','establish-pdu-session-mas','nested'
  ]);
  assert.ok(revealed.every(item=>item.options.expand===1&&
    item.options.focus===false&&item.options.select===false));
  assert.deepEqual(events.slice(0,7),[
    'workbench.files.action.focusFilesExplorer',
    'workbench.view.explorer',
    'skillStudio.packages.open',
    'reveal:establish-pdu-session',
    'reveal:establish-pdu-session-mas',
    'reveal:nested',
    'workbench.action.focusActiveEditorGroup'
  ]);
  const beforeExplicitReveal=revealed.length;
  assert.equal(await view.revealPackages(),true);
  assert.equal(revealed.length,beforeExplicitReveal+3,
    'explicit Example import can still reveal every Package after startup');
});


test('restored Package Explorer activates the Explorer container before retrying a hidden view',async()=>{
  let explorerAttempts=0,revealCalls=0;
  class Emitter{constructor(){this.listeners=new Set();this.event=listener=>{
    this.listeners.add(listener);return {dispose:()=>this.listeners.delete(listener)};
  };}fire(value){for(const listener of this.listeners)listener(value);}dispose(){this.listeners.clear();}}
  class Item{constructor(label,state){this.label=label;this.collapsibleState=state;}}
  class RelativePattern{constructor(base,pattern){this.baseUri=base;this.pattern=pattern;}}
  const noop=()=>({dispose(){}});
  const vscode={
    EventEmitter:Emitter,TreeItem:Item,RelativePattern,
    TreeItemCollapsibleState:{Collapsed:1,None:0},
    workspace:{
      workspaceFolders:[{uri:uri('/workspace/skills'),name:'skills'}],textDocuments:[],
      async findFiles(){return files;},asRelativePath:value=>value.path,
      onDidChangeWorkspaceFolders:noop
    },
    window:{createTreeView(id,{treeDataProvider}){
      assert.equal(id,'skillStudio.packages');
      return {
        visible:false,
        async reveal(){
          revealCalls++;
          // First activation races Theia's persisted layout restore; opening
          // the parent Explorer container on a later retry attaches the TreeWidget.
          if(explorerAttempts>=1){
            // Root and Dependencies reads are not proof that Skills children
            // have been loaded; the retry gate must wait for the Skills section.
            await treeDataProvider.getChildren();
            await treeDataProvider.getChildren({kind:'section',section:'dependencies'});
          }
          if(explorerAttempts>=2)
            await treeDataProvider.getChildren({kind:'section',section:'skills'});
        },
        dispose(){}
      };
    }},
    commands:{
      registerCommand(id,fn){commands.set(id,fn);return noop();},
      async executeCommand(id){if(id==='workbench.files.action.focusFilesExplorer')explorerAttempts++;}
    }
  };
  const commands=new Map(),context={subscriptions:[]};
  const view=registerPackageOverview(vscode,context);
  await view.refresh();
  const diagnostics=view.getDiagnostics();
  assert.ok(explorerAttempts>=2,'a hidden restored view must reactivate its parent Explorer container on retry');
  assert.ok(revealCalls>=6,'the restored TreeView must receive a second reveal attempt');
  assert.ok(diagnostics.treeReads>0,'the restored TreeDataProvider must be queried');
  assert.ok(diagnostics.skillsSectionReads>0,'root/dependency reads must not satisfy the Skills restore gate');
  assert.ok(diagnostics.initialRevealAttempts>=2);
  assert.equal(diagnostics.lastRevealSucceeded,true);
});

test('Explorer container activation still exposes the provider when no TreeView reveal handle is available',async()=>{
  const commands=new Map(),executedCommands=[];
  let providerReads=0;
  const noop=()=>({dispose(){}});
  const vscode={
    Uri:{joinPath:(base,...parts)=>uri(base.path+'/'+parts.join('/'))},
    EventEmitter:class{constructor(){this.event=()=>{};}fire(){}dispose(){}},
    TreeItem:class{constructor(label,state){this.label=label;this.collapsibleState=state;}},
    RelativePattern:class{constructor(base,pattern){this.baseUri=base;this.pattern=pattern;}},
    TreeItemCollapsibleState:{Collapsed:1,None:0},
    workspace:{
      workspaceFolders:[{uri:uri('/workspace/skills'),name:'skills'}],textDocuments:[],
      async findFiles(){return files;},asRelativePath:value=>value.path,
      onDidChangeWorkspaceFolders:noop
    },
    window:{
      createTreeView(){return undefined;},
      registerTreeDataProvider(id,provider){assert.equal(id,'skillStudio.packages');this.provider=provider;return noop();}
    },
    commands:{
      registerCommand(id,fn){commands.set(id,fn);return noop();},
      async executeCommand(id){
        executedCommands.push(id);
        if(id==='workbench.files.action.focusFilesExplorer'){await vscode.window.provider.getChildren({kind:'section',section:'skills'});providerReads++;}
      }
    }
  };
  const context={subscriptions:[]};
  const view=registerPackageOverview(vscode,context);
  await view.refresh();
  const diagnostics=view.getDiagnostics();
  assert.equal(diagnostics.treeViewAvailable,false);
  assert.equal(diagnostics.treeViewRevealAvailable,false);
  assert.ok(providerReads>0,'Explorer container activation must expose the registered provider');
  assert.ok(executedCommands.includes('workbench.files.action.focusFilesExplorer'));
  assert.ok(executedCommands.includes('workbench.view.explorer'));
  assert.ok(executedCommands.includes('skillStudio.packages.open'));
  assert.ok(diagnostics.treeReads>0);
  assert.ok(diagnostics.skillsSectionReads>0);
});
test('C4 registers Package Explorer and renders Skills under the unified tree',async()=>{
  const treeProviders=new Map(),commands=new Map();
  let scans=0,openedDocument=null,closedDocument=null;
  class Emitter {
    constructor(){this.event=()=>{};}
    fire(){}
    dispose(){}
  }
  class Item {
    constructor(label,state){this.label=label;this.collapsibleState=state;}
  }
  class Icon {constructor(id){this.id=id;}}
  class RelativePattern {
    constructor(base,pattern){this.baseUri=base;this.pattern=pattern;}
  }
  const noop=()=>({dispose(){}});
  const workspace={
    workspaceFolders:[],
    textDocuments:[
      {uri:uri('/workspace/skills/establish-pdu-session/scripts/evaluate.py'),isDirty:true}
    ],
    async findFiles(){scans++;return files;},
    asRelativePath(value){return value.path;},
    onDidChangeWorkspaceFolders:noop,
    onDidOpenTextDocument(handler){openedDocument=handler;return noop();},
    onDidCloseTextDocument(handler){closedDocument=handler;return noop();}
  };
  const vscode={
    EventEmitter:Emitter,TreeItem:Item,ThemeIcon:Icon,RelativePattern,
    TreeItemCollapsibleState:{Collapsed:1,None:0,Expanded:2},
    workspace,window:{
      registerTreeDataProvider(id,provider){
        treeProviders.set(id,provider);return {dispose(){}};
      }
    },
    commands:{
      registerCommand(id,fn){commands.set(id,fn);return {dispose(){}};}
    }
  };
  const context={subscriptions:[]};
  const activeProcedure={
    uri:uri('/workspace/skills/establish-pdu-session/assurance/procedure.yaml'),
    isDirty:false
  };
  const artifact={kind:'artifact-package',artifactId:'compiler-build-1',
    packageName:'establish-pdu-session',label:'establish-pdu-session · Build',
    success:true,files:[]};
  const compilerProvider={
    onDidChangeTreeData:listener=>noop(),
    async getChildren(node){return node?.kind==='artifact-package'?[]:[artifact];},
    getTreeItem(item){return new Item(item.label,item.kind==='artifact-package'?1:0);},
    getParent(){return artifact;}
  };
  registerPackageOverview(vscode,context,()=>activeProcedure,{compilerProvider});
  const refresh=commands.get('skillStudio.refreshPackages');
  assert.equal(typeof refresh,'function');
  await refresh();
  const provider=treeProviders.get('skillStudio.packages');
  assert.ok(provider);

  const sections=await provider.getChildren();
  assert.deepEqual(sections.map(item=>item.section),['skills','dependencies','artifacts']);
  assert.equal(provider.getTreeItem(sections[0]).label,'Skills');
  assert.equal(provider.getTreeItem(sections[0]).collapsibleState,2);
  assert.equal(provider.getTreeItem(sections[2]).label,'Build Artifacts');
  const artifactItems=await provider.getChildren(sections[2]);
  assert.equal(artifactItems[0].kind,'artifact-package');
  assert.equal(provider.getParent(artifactItems[0]).section,'artifacts');
  const skills=await provider.getChildren(sections[0]);
  assert.equal(skills[0].label,'3 SKILL Packages');
  const pkg=skills.find(x=>x.kind==='package'&&x.name==='establish-pdu-session');
  assert.ok(pkg);
  assert.match(pkg.description,/3\/3 core/);
  assert.match(pkg.description,/1 modified/);
  const groups=await provider.getChildren(pkg);
  assert.deepEqual(groups.map(group=>group.key),
    ['definition','assurance','schemas','scripts','references','other']);
  assert.equal(groups.find(group=>group.key==='scripts').files.length,1);
  assert.equal(groups.find(group=>group.key==='references').files.length,1);
  assert.equal(groups.find(group=>group.key==='other').files.length,1);
  const masPkg=skills.find(x=>x.kind==='package'&&x.name==='establish-pdu-session-mas');
  assert.ok(masPkg);
  const masGroups=await provider.getChildren(masPkg);
  assert.deepEqual(masGroups.map(group=>group.key),
    ['definition','assurance','schemas','scripts']);
  assert.equal(masGroups.find(group=>group.key==='scripts').files.length,1);
  assert.equal(masGroups.some(group=>group.key==='references'),false);
  assert.equal(masGroups.some(group=>group.key==='other'),false);
  const schemas=groups.find(x=>x.key==='schemas');
  const schemaFiles=await provider.getChildren(schemas);
  assert.equal(schemaFiles[0].label,'request.schema.yaml');
  assert.equal(schemaFiles[0].command.command,'skillStudio.openSchema');
  assert.equal(provider.getParent(pkg).section,'skills');
  assert.equal(provider.getParent(schemas).kind,'package');
  const schemaParent=provider.getParent(schemaFiles[0]);
  assert.equal(schemaParent.kind,'group');
  assert.equal(schemaParent.key,'schemas');
  assert.equal(schemaParent.packageRoot,pkg.rootPath);
  assert.equal(typeof openedDocument,'function');
  assert.equal(typeof closedDocument,'function');
  const beforeOpen=scans;
  openedDocument({uri:uri('/workspace/skills/establish-pdu-session/assurance/contract.yaml')});
  closedDocument({uri:uri('/workspace/skills/establish-pdu-session/scripts/evaluate.py')});
  await new Promise(resolve=>setTimeout(resolve,320));
  assert.equal(scans,beforeOpen,'opening and closing files under unchanged scan roots must not rebuild an expanded TreeView');
  const treeItem=provider.getTreeItem(pkg);
  assert.equal(treeItem.label,'establish-pdu-session');
  assert.equal(treeItem.collapsibleState,1);
});
test('Package Inventory and dependency nodes stay unavailable during Example recovery',async()=>{
  const commands=new Map(),treeProviders=new Map();
  class Emitter{constructor(){this.event=()=>{};}fire(){}dispose(){}}
  class Item{constructor(label,state){this.label=label;this.collapsibleState=state;}}
  class RelativePattern{constructor(base,pattern){this.baseUri=base;this.pattern=pattern;}}
  const noop=()=>({dispose(){}});
  let scans=0;
  const vscode={
    EventEmitter:Emitter,TreeItem:Item,RelativePattern,
    TreeItemCollapsibleState:{Collapsed:1,None:0,Expanded:2},
    workspace:{
      workspaceFolders:[{uri:uri('/global-storage/skill-studio-demo')}],
      textDocuments:[],
      async findFiles(){scans++;return files;},
      asRelativePath:value=>value.path,
      onDidChangeWorkspaceFolders:noop
    },
    window:{registerTreeDataProvider(id,provider){
      treeProviders.set(id,provider);return noop();
    }},
    commands:{registerCommand(id,fn){commands.set(id,fn);return noop();}}
  };
  const context={subscriptions:[]};
  const view=registerPackageOverview(vscode,context,()=>null,{
    getAvailability:()=>({state:'RECOVERY_REQUIRED',
      message:'Example replacement rollback is incomplete; retry startup recovery'})
  });
  await commands.get('skillStudio.refreshPackages')();
  assert.equal(scans,0,'blocked Example must not be scanned');
  const diagnostics=view.getDiagnostics();
  assert.equal(diagnostics.state,'unavailable');
  assert.equal(diagnostics.availabilityState,'RECOVERY_REQUIRED');
  assert.match(diagnostics.message,/rollback is incomplete/);
  const provider=treeProviders.get('skillStudio.packages');
  const sections=await provider.getChildren();
  const skills=await provider.getChildren(sections[0]);
  assert.equal(skills[0].kind,'summary');
  assert.equal(skills[1].kind,'notice');
  const dependencies=await provider.getChildren(sections[1]);
  assert.equal(dependencies[0].kind,'message');
  assert.match(dependencies[0].text,/rollback is incomplete/);
});
test('An in-flight Package Inventory scan cannot publish READY after Example replacement starts',async()=>{
  const commands=new Map(),treeProviders=new Map();
  class Emitter{constructor(){this.event=()=>{};}fire(){}dispose(){}}
  class Item{constructor(label,state){this.label=label;this.collapsibleState=state;}}
  class RelativePattern{constructor(base,pattern){this.baseUri=base;this.pattern=pattern;}}
  const noop=()=>({dispose(){}});
  let scans=0,resolveScan;
  const pending=new Promise(resolve=>{resolveScan=resolve;});
  const availability={state:'READY',message:null};
  const vscode={
    EventEmitter:Emitter,TreeItem:Item,RelativePattern,
    TreeItemCollapsibleState:{Collapsed:1,None:0,Expanded:2},
    workspace:{
      workspaceFolders:[{uri:uri('/global-storage/skill-studio-demo')}],
      textDocuments:[],
      async findFiles(){scans++;return pending;},
      asRelativePath:value=>value.path,
      onDidChangeWorkspaceFolders:noop
    },
    window:{registerTreeDataProvider(id,provider){
      treeProviders.set(id,provider);return noop();
    }},
    commands:{registerCommand(id,fn){commands.set(id,fn);return noop();}}
  };
  const view=registerPackageOverview(vscode,{subscriptions:[]},()=>null,{
    getAvailability:()=>availability
  });
  const scanPromise=view.refresh();
  await new Promise(resolve=>setImmediate(resolve));
  assert.ok(scans>=1,'at least one scan should be waiting on the deferred file listing');
  availability.state='IN_PROGRESS';
  availability.message='Example replacement is committing';
  resolveScan(files);
  await scanPromise;
  const diagnostics=view.getDiagnostics();
  assert.equal(diagnostics.state,'unavailable');
  assert.equal(diagnostics.availabilityState,'IN_PROGRESS');
  assert.equal(diagnostics.packageCount,0);
  const provider=treeProviders.get('skillStudio.packages');
  const sections=await provider.getChildren();
  const skills=await provider.getChildren(sections[0]);
  assert.equal(skills[0].kind,'summary');
  assert.equal(skills[1].kind,'notice');
});



test('An in-flight dependency-tree read cannot publish stale nodes after Example replacement starts',async()=>{
  const commands=new Map(),treeProviders=new Map();
  class Emitter{constructor(){this.event=()=>{};}fire(){}dispose(){}}
  class Item{constructor(label,state){this.label=label;this.collapsibleState=state;}}
  class RelativePattern{constructor(base,pattern){this.baseUri=base;this.pattern=pattern;}}
  const noop=()=>({dispose(){}});
  let resolveDependencies;
  const pending=new Promise(resolve=>{resolveDependencies=resolve;});
  const availability={state:'READY',message:null};
  const vscode={
    EventEmitter:Emitter,TreeItem:Item,RelativePattern,
    TreeItemCollapsibleState:{Collapsed:1,None:0,Expanded:2},
    workspace:{
      workspaceFolders:[{uri:uri('/global-storage/skill-studio-demo')}],
      textDocuments:[],
      async findFiles(){return files;},
      asRelativePath:value=>value.path,
      onDidChangeWorkspaceFolders:noop
    },
    window:{registerTreeDataProvider(id,provider){
      treeProviders.set(id,provider);return noop();
    }},
    commands:{registerCommand(id,fn){commands.set(id,fn);return noop();}}
  };
  registerPackageOverview(vscode,{subscriptions:[]},()=>null,{
    getAvailability:()=>availability,
    dependenciesProvider:{async getChildren(){return pending;}}
  });
  const provider=treeProviders.get('skillStudio.packages');
  const sections=await provider.getChildren();
  const dependencyRead=provider.getChildren(sections[1]);
  await new Promise(resolve=>setImmediate(resolve));
  availability.state='IN_PROGRESS';
  availability.message='Example replacement is committing';
  resolveDependencies([{kind:'dependency',label:'stale snapshot'}]);
  const result=await dependencyRead;
  assert.equal(result.length,1);
  assert.equal(result[0].kind,'message');
  assert.match(result[0].text,/replacement is committing/);
});
