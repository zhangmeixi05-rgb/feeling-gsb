const cloud = require('wx-server-sdk');
cloud.init();
const db = cloud.database();
const _ = db.command;

exports.main = async (event, context) => {
  const { userId } = event;

  if (!userId) {
    return {
      success: false,
      message: '缺少 userId'
    };
  }

  try {
    // 获取收到的申请（包括已处理和未处理的）
    const receivedRes = await db.collection('fellow')
      .where({
        friendId: userId
      })
      .orderBy('timestamp', 'desc')
      .get();

    // 获取发出的申请
    const sentRes = await db.collection('fellow')
      .where({
        userId: userId
      })
      .orderBy('timestamp', 'desc')
      .get();

    // 获取发出申请的目标用户信息
    const sentFriendIds = sentRes.data.map(item => item.friendId);
    let sentFriendInfoMap = {};
    
    if (sentFriendIds.length > 0) {
      const sentFriendInfo = await db.collection('users')
        .where({
          _id: _.in(sentFriendIds)
        })
        .get();
      
      sentFriendInfoMap = sentFriendInfo.data.reduce((map, user) => {
        map[user._id] = user;
        return map;
      }, {});
    }

    // 处理收到的申请数据
    const receivedRequests = receivedRes.data.map(item => ({
      ...item,
      type: 'received',
      status: item.isAgree === true ? 'accepted' : (item.isAgree === false ? 'rejected' : 'pending')
    }));

    // 处理发出的申请数据
    const sentRequests = sentRes.data.map(item => ({
      ...item,
      type: 'sent',
      targetNickName: sentFriendInfoMap[item.friendId]?.nickName || '未知用户',
      targetAvatarUrl: sentFriendInfoMap[item.friendId]?.avatarUrl || '',
      status: item.isAgree === true ? 'accepted' : (item.isAgree === false ? 'rejected' : 'pending')
    }));

    return {
      success: true,
      data: {
        received: receivedRequests,
        sent: sentRequests
      }
    };
  } catch (error) {
    console.error('获取好友申请历史失败', error);
    return {
      success: false,
      message: error.message
    };
  }
};
