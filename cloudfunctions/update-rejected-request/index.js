const cloud = require('wx-server-sdk');
cloud.init();
const db = cloud.database();

exports.main = async (event, context) => {
  const { requestId, userId, friendId, userInfo, friendInfo } = event;

  if (!requestId) {
    return { success: false, message: '缺少 requestId' };
  }

  try {
    const requestRes = await db.collection('fellow').doc(requestId).get();
    const requestData = requestRes.data;

    if (requestData.isAgree !== false) {
      return { success: false, message: '该申请不是被拒绝状态' };
    }

    await db.collection('fellow').doc(requestId).update({
      data: {
        isAgree: true
      }
    });

    const friendCol = db.collection('friend');

    const exist1 = await friendCol.where({ userId, friendId }).count();
    if (exist1.total === 0) {
      await friendCol.add({
        data: {
          userId,
          friendId,
          nickName: friendInfo?.nickName || '',
          avatarUrl: friendInfo?.avatarUrl || '',
          createdAt: db.serverDate()
        }
      });
    }

    const exist2 = await friendCol.where({ userId: friendId, friendId: userId }).count();
    if (exist2.total === 0) {
      await friendCol.add({
        data: {
          userId: friendId,
          friendId: userId,
          nickName: userInfo?.nickName || '',
          avatarUrl: userInfo?.avatarUrl || '',
          createdAt: db.serverDate()
        }
      });
    }

    return { success: true, message: '已重新通过申请' };
  } catch (err) {
    console.error('修改拒绝申请失败', err);
    return {
      success: false,
      message: '操作失败',
      error: err.message
    };
  }
};
