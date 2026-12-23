const {chromium}=require('playwright'),assert=require('node:assert/strict');
(async()=>{
 const browser=await chromium.launch({channel:'chrome',headless:true});
 try {
 const page=await browser.newPage();
 page.setDefaultTimeout(12000);
 page.on('pageerror',e=>console.log(e.message));
 const s={_id:'s',name:'Test Coordinator',email:'student@example.test',isInactive:true,pendingCount:1};
 const rows=['Alpha','Beta','Gamma','Delta'].map((name,i)=>({_id:String(i),name,department:i===1?'ECE':'CSE',batch:i===1?2025:2024,assignedTo:i>1?s:null,verificationStage:i===3?'ADMIN_APPROVED':'PENDING_SUBMISSION',escalationLevel:i===2?'LEVEL_2_STAFF':'NONE'}));
 let mail=0;
 await page.route('**/*',route=>{
 const req=route.request(),url=new URL(req.url()),p=url.pathname;
 if(url.hostname!=='127.0.0.1')return route.abort();
 if(!p.startsWith('/api/'))return route.continue();
 const send=(json,status=200)=>route.fulfill({json,status});
 if(p.endsWith('/auth/me'))return send({user:{name:'Test Staff',role:'STAFF_COORDINATOR'}});
 if(p==='/api/alumni')return send({data:rows,pages:1});
 if(p.endsWith('/students')||p.endsWith('/activity'))return send({data:[{...s,totalAssigned:rows.filter(r=>r.assignedTo).length}]});
 if(p.endsWith('/allocate')){assert.deepEqual(req.postDataJSON().alumniIds,['0']);rows[0].assignedTo=s}
 else if(p.endsWith('/0/reassign'))rows[0].assignedTo=null;
 else if(p.endsWith('/2/escalation'))rows[2].escalationLevel=req.postDataJSON().escalationLevel;
 else if(p.endsWith('send-initiative-mail')){mail++;return send({message:'535 test failure'},500)}
 else if(p.endsWith('remind-initiative'))mail++;
 else return send({},404);
 return send({success:true,message:'Test delivered'});
 });
 await page.goto('http://127.0.0.1:5173/staff',{waitUntil:'domcontentloaded',timeout:60000});
 const click=t=>page.getByText(t,{exact:false}).first().click();
 await page.getByText('Alpha',{exact:true}).waitFor({timeout:60000});
 await page.getByLabel('Department',{exact:true}).selectOption('CSE');
 await page.getByLabel('Batch',{exact:true}).selectOption('2024');
 await page.getByLabel('Select all visible unassigned alumni').check();
 assert.equal(await page.locator('tbody input:checked').count(),1);
 await page.locator('form select').last().selectOption('s');
 await click('Assign Selected');
 await page.getByText('No matching alumni').waitFor();
 await click('Assigned Alumni');
 await page.getByText('Alpha',{exact:true}).waitFor();
 const action=name=>page.locator('tbody tr').filter({hasText:name}).getByRole('button');
 assert(await action('Delta').isDisabled());
 await action('Alpha').click();
 await page.getByLabel('Alpha',{exact:true}).waitFor();
 console.log('PASS filters, selection, assign, approved lock, return');
 await click('Level-2 Escalation Queue');
 await click('Escalate to Head');
 await page.getByText(/No Level-2/).waitFor();
 assert.equal(rows[2].escalationLevel,'LEVEL_3_HOD');
 await click('Dispatch Assignment');
 await page.getByText('535 test failure').waitFor();
 await click('Coordinator Activity');
 await click('Send Initiative / Reminder');
 await page.getByText('Mail Sent (Today)').waitFor();
 assert.equal(mail,2);
 console.log('PASS forward, error toast, reminder');
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
