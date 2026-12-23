const test = require('node:test');
const assert = require('node:assert/strict');
const net = require('node:net');
const express = require('express');
const Alumni = require('./models/Alumni');
const User = require('./models/User');
const Log = require('./models/CoordinatorReminderLog');
const staff = require('./controllers/staffController');

test('allocation, reassign, approval and escalation with isolated model doubles', async t => {
  const { staffRows } = await import('../frontend/src/services/staffRows.mjs');
  const row = { _id: '1', batch: 2024, department: 'CSE', assignedTo: null, escalationLevel: 'NONE' };
  const rows = [row, { batch: 2025, department: 'EEE' }, { ...row, assignedTo: 'other' }];
  const view = () => staffRows(rows, false, 'CSE', '2024');
  assert.deepEqual(view().visible.map(r => r._id), ['1']);
  assert.deepEqual(view().batches, ['2025','2024']);
  t.mock.method(User, 'findById', async () => ({ role: 'STUDENT_COORDINATOR', isActive: true }));
  t.mock.method(Alumni, 'updateMany', async (q, update) => {
    assert.equal(q.assignedTo, null);
    assert.equal(q.verificationStage.$ne, 'ADMIN_APPROVED');
    Object.assign(row, update.$set);
    return { modifiedCount: 1 };
  });
  t.mock.method(Alumni, 'findOneAndUpdate', async (q, update) => {
    assert.equal(q.verificationStage.$ne, 'ADMIN_APPROVED');
    if (row.verificationStage === 'ADMIN_APPROVED') return null;
    if (q.assignedTo === 's' && row.assignedTo !== 's') return null;
    if (q.escalationLevel?.$in && !q.escalationLevel.$in.includes(row.escalationLevel)) return null;
    if (typeof q.escalationLevel === 'string' && q.escalationLevel !== row.escalationLevel) return null;
    return Object.assign(row, update.$set);
  });
  const req = { body: { alumniIds: ['1'], studentId: 's' }, params: { id:'1', alumniId:'1' }, user: { role:'STAFF_COORDINATOR' } };
  const res = { status(code){this.code=code;return this}, json(x){return x} };
  await staff.allocateQuota(req,res);
  assert.equal(view().visible.length,0);
  assert.equal(view().assigned.length,2);
  await staff.reassign(req,res);
  assert.equal(view().visible.length,1);
  req.user.id = 's';
  async function transition(role, escalationLevel, expected) {
    req.user.role = role;
    req.body.escalationLevel = escalationLevel;
    res.code = 200;
    await staff.handleEscalation(req,res);
    assert.equal(res.code, expected);
  }
  for (const role of ['BACK_OFFICER','CHAMBER_BACK_OFFICER']) {
    await transition(role,'LEVEL_2_STAFF',403);
    await transition(role,'NONE',403);
  }
  await transition('STUDENT_COORDINATOR','LEVEL_2_STAFF',409);
  await staff.allocateQuota(req,res);
  await transition('STUDENT_COORDINATOR','LEVEL_3_HOD',403);
  await transition('HEAD_OFFICER','LEVEL_4_CHAMBER_HEAD',409);
  for (const target of ['NONE','LEVEL_3_HOD']) {
    req.user.role = 'STUDENT_COORDINATOR';
    req.body.escalationLevel = 'LEVEL_2_STAFF';
    await staff.handleEscalation(req,res);
    assert.equal(view().level2EscalationQueue.length,1);
    req.user.role = 'STAFF_COORDINATOR';
    req.body.escalationLevel = target;
    await staff.handleEscalation(req,res);
    assert.equal(row.escalationLevel,target);
    assert.equal(view().level2EscalationQueue.length,0);
  }
  await transition('ADMIN','NONE',409);
  await transition('HEAD_OFFICER','LEVEL_4_CHAMBER_HEAD',200);
  assert.equal(row.escalationLevel,'LEVEL_4_CHAMBER_HEAD');
  await transition('ADMIN','NONE',200);
  assert.equal(row.escalationLevel,'NONE');
  row.verificationStage = 'ADMIN_APPROVED';
  await transition('STUDENT_COORDINATOR','LEVEL_2_STAFF',409);
  req.user.role = 'STAFF_COORDINATOR';
  req.body.escalationLevel = 'LEVEL_3_HOD';
  for (const action of [staff.reassign,staff.handleEscalation]) {
    res.code = 200;
    await action(req,res);
    assert.equal(res.code,409);
  }
});

test('both HTTP mail triggers via loopback SMTP', {timeout:120000}, async t => {
  const messages = [];
  let reject = false;
  const smtp = net.createServer(socket => {
    let buffer = '', data = false, body = '';
    const send = s => socket.write(s+'\r\n');
    send('220 local.test');
    socket.on('data', chunk => {
      buffer += chunk;
      while (buffer.includes('\r\n')) {
        const line = buffer.slice(0,buffer.indexOf('\r\n'));
        buffer = buffer.slice(line.length+2);
        if (data && line !== '.') { body += line+'\n'; continue; }
        if (data) { messages.push(body); data=false; send('250 accepted'); }
        else if (/^EHLO/.test(line)) send('250-local.test\r\n250 AUTH PLAIN');
        else if (/^AUTH/.test(line)) send(reject ? '535 authentication denied' : '235 OK');
        else if (line==='DATA') { data=true; send('354 go'); }
        else if (line==='QUIT') socket.end('221 bye\r\n');
        else send('250 OK');
      }
    });
  });
  await new Promise(resolve=>smtp.listen(0,'127.0.0.1',resolve));
  t.after(()=>smtp.close());
  Object.assign(process.env,{ EMAIL_HOST:'127.0.0.1',EMAIL_PORT:String(smtp.address().port),EMAIL_SECURE:'false',EMAIL_USER:'sender@example.test',EMAIL_PASSWORD:'test' });
  t.mock.method(User,'findById',async id=>({_id:id,name:'Student',role:'STUDENT_COORDINATOR',email:'student@example.test',isActive:true}));
  t.mock.method(Alumni,'find',()=>({select:async()=>[{batch:2024}]}));
  t.mock.method(Alumni,'countDocuments',async()=>1);
  t.mock.method(Alumni,'updateMany',async()=>({}));
  t.mock.method(Log,'exists',async()=>false);
  t.mock.method(Log,'create',async x=>x);
  let role = 'HEAD_OFFICER';
  t.mock.method(require('./middleware/authMiddleware'),'protect',(req,res,next)=>{
    req.user={role,email:'staff@example.test',name:'Staff',id:'staff'};
    next();
  });
  const app = express();
  app.use('/staff',require('./routes/staffRoutes'));
  const http = app.listen(0,'127.0.0.1');
  await new Promise(resolve=>http.once('listening',resolve));
  t.after(()=>http.close());
  const post = path=>fetch('http://127.0.0.1:'+http.address().port+'/staff/'+path,{method:'POST'});
  for (const path of ['student-coordinators/a/send-initiative-mail','coordinators/b/remind-initiative']) {
    role='HEAD_OFFICER';
    assert.equal((await post(path)).status,403);
    role='STAFF_COORDINATOR';
    reject=false;
    const ok=await post(path);
    assert.equal(ok.status,200,await ok.text());
    assert.match(messages.at(-1),/Reply-To: staff@example.test/i);
    assert.equal((await post(path)).status,429);
    reject=true;
    const fail=await post(path.replace('/','/fail'));
    assert.equal(fail.status,500);
    assert.match((await fail.json()).message,/535/);
  }
  assert.equal(messages.length,2);
});
