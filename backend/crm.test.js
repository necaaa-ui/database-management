const assert = require('node:assert/strict');
const test = require('node:test');
const mongoose = require('mongoose');
const { MongoMemoryServer } = require('mongodb-memory-server');
const { randomUUID } = require('node:crypto');
const User = require('./models/User');
const Alumni = require('./models/Alumni');

test('isolated CRM role handoffs', { timeout: 180000 }, async t => {
  const mongo = await MongoMemoryServer.create({ binary: { version: '8.2.6' } });
  t.after(async () => { await mongoose.disconnect(); await mongo.stop(); });
  Object.assign(process.env, { NODE_ENV: 'test', FRONTEND_URL: 'http://localhost:3000',
    MONGO_URI: mongo.getUri(), JWT_SECRET: randomUUID() });
  await mongoose.connect(process.env.MONGO_URI);
  const app = require('./server');
  const server = app.listen(0, '127.0.0.1');
  await new Promise(resolve => server.once('listening', resolve));
  t.after(() => server.close());
  const origin = 'http://127.0.0.1:' + server.address().port;
  const roles = { student:'STUDENT_COORDINATOR', staff:'STAFF_COORDINATOR',
    'back-office':'CHAMBER_BACK_OFFICER', 'head-office':'HEAD_OFFICER', admin:'ADMIN' };
  const accounts = {};
  for (const [name,role] of Object.entries(roles)) {
    const email = name+'@example.test', password = randomUUID();
    const user = await User.create({ name, role, email, password, registrationStatus:'APPROVED' });
    const response = await fetch(origin+'/api/auth/login', {method:'POST',
      headers:{'Content-Type':'application/json'},body:JSON.stringify({email,password})});
    assert.equal(response.status,200);
    const cookie = response.headers.get('set-cookie').split(';')[0];
    accounts[name] = { id:user.id, cookie };
  }
  async function api(name,path,body,method='GET',expected=200) {
    const res = await fetch(origin+'/dbms/'+path,{ method,
      headers:{Cookie:accounts[name].cookie,'Content-Type':'application/json'},body:JSON.stringify(body)});
    const json = await res.json();
    assert.equal(res.status,expected,path+' '+JSON.stringify(json.message));
    return json;
  }
  const alumni = await Alumni.create({name:'Test Alumni',batch:'2024',department:'CSE'});
  const id = alumni.id;
  const assign = {studentId:accounts.student.id, alumniIds:[id]};
  await api('staff','staff/allocate',assign,'POST');
  await api('staff','staff/allocate',assign,'POST',409);
  await api('staff','staff/alumni/'+id+'/reassign',{assignedTo:assign.studentId},'POST');
  assert.equal((await Alumni.findById(id)).assignedTo,null);
  await api('student','alumni/'+id+'/log-call',{outcome:'ATTENDED'},'POST',404);
  await api('student','alumni/'+id+'/update-data',{name:'Stale'},'PUT',404);
  await api('staff','staff/allocate',assign,'POST');
  await api('student','alumni/'+id+'/log-call',{outcome:'ATTENDED'},'POST');
  const change = (name,escalationLevel,status) => api(name,'alumni/'+id+'/escalation',
    {escalationLevel,remark:'QA'},'PUT',status);
  await change('back-office','LEVEL_2_STAFF',403);
  await change('student','LEVEL_2_STAFF');
  await change('staff','LEVEL_3_HOD');
  await change('head-office','LEVEL_4_CHAMBER_HEAD');
  await change('admin','NONE');
  assert.equal((await Alumni.findById(id)).escalationLevel,'NONE');
  const XLSX = require('xlsx');
  const { parseMasterSheetAlumni, HEADER_ALIASES, normalizeHeader } = require('./utils/excelParser');
  const endpoint = 'admin/export-verified-alumni';
  const range = '?fromDate=2024-02-29&toDate=2024-02-29';
  for (const role of Object.keys(roles).filter(r => r !== 'admin')) {
    await api(role,endpoint+range,undefined,'GET',403);
  }
  for (const query of ['',range+'&format=pdf','?fromDate=2024-02-30&toDate=2024-03-01','?fromDate=2024-03-01&toDate=2024-02-29']) {
    await api('admin',endpoint+query,undefined,'GET',400);
  }
  const empty = await api('admin',endpoint+range,undefined,'GET',404);
  assert.equal(empty.message,'No verified alumni records found for the selected date range.');
  const start = Date.parse('2024-02-29T00:00:00+05:30');
  const end = start + 86400000 - 1;
  await Alumni.collection.insertMany([end,start-1,start,end+1,start+1].map((time,i)=>({
    name:'Alumni '+i, email:'fixture'+i+'@example.test', mobile:'9876543210', batch:'2024', department:'CSE',
    verificationStage:i===4?'PENDING_SUBMISSION':'ADMIN_APPROVED',
    approvedAt:i===2?null:new Date(time), updatedAt:new Date(i===2?start:start+5),
    professional:{company:'Company, Ltd',position:'Engineer',skills:['JS','SQL']},
    contributions:{mentorStudents:false}, backOfficerRemarks:'=1+1'
  })));
  for (const format of ['xlsx','csv']) {
    const res = await fetch(origin+'/api/'+endpoint+range+(format==='xlsx'?'':'&format=csv'),{
      headers:{cookie:accounts.admin.cookie}
    });
    assert.equal(res.status,200);
    assert.equal(res.headers.get('content-disposition'),'attachment; filename="verified-alumni_2024-02-29_to_2024-02-29.'+format+'"');
    assert.equal(res.headers.get('x-export-count'),'2');
    const buffer=Buffer.from(await res.arrayBuffer());
    const book=XLSX.read(buffer,{type:'buffer',raw:true});
    const [headers,...rows]=XLSX.utils.sheet_to_json(book.Sheets[book.SheetNames[0]],{header:1});
    assert.equal(headers.length,Object.keys(HEADER_ALIASES).length);
    Object.values(HEADER_ALIASES).forEach((aliases,i)=>assert.ok(aliases.includes(normalizeHeader(headers[i])),headers[i]));
    assert.deepEqual(rows.map(row=>row[0]),['Alumni 2','Alumni 0']);
    const parsed=parseMasterSheetAlumni(buffer);
    assert.equal(parsed.parsedAlumni.length,2);
    assert.equal(parsed.parsedAlumni[0].professional.position,'Engineer');
    assert.equal(parsed.parsedAlumni[0].professional.company,'Company, Ltd');
    assert.equal(parsed.parsedAlumni[0].contributions.mentorStudents,false);
    console.log(format,headers.join(' | '));
  }
  if (!process.env.CRM_BROWSER_TEST) return;
  const browser = await require('playwright').chromium.launch({channel:'chrome'});
  t.after(()=>browser.close());
  const failures=[];
  for (const name of [...Object.keys(roles),'analytics','dashboard']) {
    const page = await browser.newPage();
    const account = accounts[name] || accounts.admin;
    page.on('pageerror',e=>failures.push(name+' '+e.message));
    await page.route('**/*', async route=>{
      const url=new URL(route.request().url());
      if (url.origin!=='http://127.0.0.1:5173') return route.abort();
      if (!url.pathname.startsWith('/api/')) return route.continue();
      const response=await route.fetch({url:origin+url.pathname+url.search,
        headers:{...route.request().headers(),cookie:account.cookie,origin:'http://localhost:3000'}});
      if(response.status()>=400) failures.push(name+' '+url.pathname+' '+response.status());
      return route.fulfill({response});
    });
    await page.goto('http://127.0.0.1:5173/'+name,{waitUntil:'networkidle'});
    await page.getByText('Verifying Session',{exact:true}).waitFor({state:'hidden'});
    await page.waitForFunction(()=>document.body.innerText.length>70 && !document.body.innerText.includes('Verifying Session'),null,{timeout:15000}).catch(()=>{});
    await page.waitForLoadState('networkidle');
    const body=await page.locator('body').innerText();
    console.log(name,body.slice(0,85));
    if(body.length<60 || body.includes('Verifying Session')) failures.push(name+' empty dashboard');
    await page.unrouteAll({behavior:"wait"});
    await page.close();
  }
  assert.deepEqual(failures,[]);
});
