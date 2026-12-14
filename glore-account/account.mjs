const el=id=>document.getElementById(id);
const owner='weZtToUE1fRLBJ5CVMjBS9AmpdT2';
const form=el('change');
const note=s=>el('status').textContent=s;
function stop(text){
  form.reset();
  form.hidden=true;
  note(text);
}
el('copy').onclick=async()=>{
  try{
    await navigator.clipboard.writeText(el('cmd').value+'\n');
    el('copy').textContent='Команда скопирована';
  }catch{
    el('cmd').select();
    el('copy').textContent='Выбери «Скопировать»';
  }
};
async function init(){
  if(window.top!==window.self)return stop('Открой страницу в отдельной вкладке.');
  const base='https://www.gstatic.com/firebasejs/11.10.0/';
  const [{initializeApp},api]=await Promise.all([import(base+'firebase-app.js'),import(base+'firebase-auth.js')]);
  const auth=api.getAuth(initializeApp(window.RUNE_FIREBASE,'rune-profile'));
  await auth.authStateReady();
  const user=auth.currentUser;
  if(user?.uid!==owner)return stop('Здесь нет активного входа glorecom. Открой ссылку в том же браузере, где играешь. Если не вышло, воспользуйся восстановлением ниже.');
  note('Сохрани новый пароль в менеджере паролей. Ник и игровой прогресс останутся прежними.');
  form.onsubmit=async e=>{
    e.preventDefault();
    if(el('save').disabled)return;
    if(auth.currentUser!==user||user.uid!==owner)return stop('Профиль сменился. Открой страницу заново.');
    const first=el('first'),second=el('second');
    if(first.value!==second.value){el('msg').textContent='Пароли не совпадают.';second.focus();return}
    el('msg').textContent='Сохраняем…';
    el('save').disabled=first.disabled=second.disabled=true;
    try{
      await api.updatePassword(user,first.value);
      stop('Пароль glorecom изменён. Используй его для входа в игру и панель управления.');
      el('back').hidden=false;
      el('help').hidden=true;
      el('msg').textContent='';
    }catch(err){
      el('msg').textContent='';
      if(['auth/requires-recent-login','auth/user-token-expired','auth/invalid-user-token'].includes(err.code)){
        stop('Firebase требует повторный вход. Если старый пароль забыт, используй способ ниже.');
        el('help').open=true;
      }else el('msg').textContent=err.code==='auth/network-request-failed'?'Проверь подключение. Смена не подтверждена.':'Смена не подтверждена. Проверь требования к паролю или попробуй позже.';
    }finally{el('save').disabled=first.disabled=second.disabled=false}
  };
  form.hidden=false;
}
window.addEventListener('pagehide',()=>form.reset());
init().catch(()=>stop('Не удалось подключиться к Firebase. Проверь интернет и обнови страницу.'));
