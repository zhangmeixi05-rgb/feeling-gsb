const cloud = require('wx-server-sdk');
cloud.init();
const db = cloud.database();
const _ = db.command;

exports.main = async (event, context) => {
  const { userId, filterType = 'all' } = event;

  if (!userId) {
    return {
      success: false,
      message: '缺少 userId'
    };
  }

  try {
    let filter;

    if (filterType === 'sent') {
      filter = { userId };
    } else if (filterType === 'received') {
      filter = { friendId: userId };
    } else {
      filter = _.or([
        { userId },
        { friendId: userId }
      ]);
    }

    const res = await db.collection('fellow')
      .where(filter)
      .orderBy('timestamp', 'desc')
      .limit(100)
      .get();

    const list = res.data || [];

    for (let item of list) {
      if (item.userId === userId) {
        item.isSent = true;
        const friendInfo = await db.collection('users').doc(item.friendId).get();
        if (friendInfo.data) {
          item.friendNickName = friendInfo.data.nickName;
          item.friendAvatar = friendInfo.data.avatarUrl;
        }
      } else {
        item.isSent = false;
      }
    }

    return {
      success: true,
      data: list
    };

  } catch (error) {
    console.error('获取历史记录失败', error);
    return {
      success: false,
      message: error.message
    };
  }
};