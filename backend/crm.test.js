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
