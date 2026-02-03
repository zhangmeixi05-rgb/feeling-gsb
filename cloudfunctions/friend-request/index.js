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
    // 只获取待处理的请求（status: 'pending'）
    const res = await db.collection('fellow')
      .where({
        friendId: userId,
        status: 'pending'
      })
      .get();

      return {
        success: true,
        data: res.data
      };

  } catch (error) {
    return {
      success: false,
      message: error.message
    };
  }
};
