const cloud = require('wx-server-sdk');
cloud.init();
const db = cloud.database();

exports.main = async (event, context) => {
  const { userId } = event;

  console.log('获取历史记录，userId:', userId);

  if (!userId) {
    return {
      success: false,
      message: '缺少 userId'
    };
  }

  try {
    // 获取收到的所有申请（包括待处理、已通过、已拒绝）
    const receivedRes = await db.collection('fellow')
      .where({
        friendId: userId
      })
      .orderBy('timestamp', 'desc')
      .get();

    console.log('收到的申请原始数据:', receivedRes.data);

    // 获取发出的所有申请（包括待处理、已通过、已拒绝）
    const sentRes = await db.collection('fellow')
      .where({
        userId: userId
      })
      .orderBy('timestamp', 'desc')
      .get();

    console.log('发出的申请原始数据:', sentRes.data);

    // 处理收到的申请
    const receivedRequests = [];
    for (const item of receivedRes.data) {
      // 查询申请人的最新信息
      try {
        const userRes = await db.collection('users').doc(item.userId).get();
        receivedRequests.push({
          ...item,
          type: 'received',
          displayName: userRes.data?.nickName || item.nickName || '未知用户',
          displayAvatar: userRes.data?.avatarUrl || item.avatarUrl || '/img/moren.png'
        });
      } catch (e) {
        receivedRequests.push({
          ...item,
          type: 'received',
          displayName: item.nickName || '未知用户',
          displayAvatar: item.avatarUrl || '/img/moren.png'
        });
      }
    }

    // 处理发出的申请 - 需要查询对方的用户信息
    const sentRequests = [];
    for (const item of sentRes.data) {
      try {
        const userRes = await db.collection('users').doc(item.friendId).get();
        sentRequests.push({
          ...item,
          type: 'sent',
          displayName: userRes.data?.nickName || '未知用户',
          displayAvatar: userRes.data?.avatarUrl || '/img/moren.png'
        });
      } catch (e) {
        sentRequests.push({
          ...item,
          type: 'sent',
          displayName: '未知用户',
          displayAvatar: '/img/moren.png'
        });
      }
    }

    // 合并并按时间排序
    const allRequests = [...receivedRequests, ...sentRequests]
      .sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp));

    return {
      success: true,
      data: allRequests,
      received: receivedRequests,
      sent: sentRequests
    };

  } catch (error) {
    console.error('获取好友申请历史失败：', error);
    return {
      success: false,
      message: error.message
    };
  }
};
