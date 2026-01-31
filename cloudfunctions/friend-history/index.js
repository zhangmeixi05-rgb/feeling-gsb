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
    const sentRequests = await db.collection('fellow')
      .where({
        userId: userId
      })
      .get();

    const receivedRequests = await db.collection('fellow')
      .where({
        friendId: userId
      })
      .get();

    const sentList = sentRequests.data.map(item => ({
      ...item,
      type: 'sent',
      statusText: item.isAgree === true ? '已通过' : (item.isAgree === false ? '已拒绝' : '待处理')
    }));

    const receivedList = receivedRequests.data.map(item => ({
      ...item,
      type: 'received',
      statusText: item.isAgree === true ? '已通过' : (item.isAgree === false ? '已拒绝' : '待处理')
    }));

    const allRequests = [...sentList, ...receivedList].sort((a, b) => {
      return new Date(b.createTime || 0) - new Date(a.createTime || 0);
    });

    return {
      success: true,
      data: allRequests
    };
  } catch (error) {
    return {
      success: false,
      message: error.message
    };
  }
};
