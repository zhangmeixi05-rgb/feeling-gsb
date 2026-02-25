const cloud = require('wx-server-sdk');
cloud.init();
const db = cloud.database();

exports.main = async (event, context) => {
  const { userId } = event;

  if (!userId) {
    return {
      success: false,
      message: '缺少 userId'
    };
  }

  try {
    const [sentRequests, receivedRequests] = await Promise.all([
      db.collection('fellow')
        .where({
          userId: userId
        })
        .orderBy('timestamp', 'desc')
        .get(),
      
      db.collection('fellow')
        .where({
          friendId: userId
        })
        .orderBy('timestamp', 'desc')
        .get()
    ]);

    const sentWithStatus = sentRequests.data.map(item => ({
      ...item,
      type: 'sent',
      statusText: item.isAgree === true ? '已同意' : (item.isAgree === false ? '已拒绝' : '待处理')
    }));

    const receivedWithStatus = receivedRequests.data.map(item => ({
      ...item,
      type: 'received',
      statusText: item.isAgree === true ? '已同意' : (item.isAgree === false ? '已拒绝' : '待处理')
    }));

    return {
      success: true,
      data: {
        sent: sentWithStatus,
        received: receivedWithStatus
      }
    };
  } catch (error) {
    return {
      success: false,
      message: error.message
    };
  }
};
