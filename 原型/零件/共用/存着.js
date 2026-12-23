// 记在这台电脑里的小设置：标准还是极简、长河里藏了哪几个项目。隔离框（问答台里的小样）里不让存，就只管这一次
export const 取 = (钥匙) => { try { return localStorage.getItem(钥匙); } catch { return null; } };
export const 存 = (钥匙, 值) => { try { localStorage.setItem(钥匙, 值); } catch { /* 不让存就算了 */ } };
