const cloud = require('wx-server-sdk');
cloud.init();
const db = cloud.database();

exports.main = async (event, context) => {
  const { userId, friendId } = event;

  if (!userId || !friendId) {
    return { success: false, message: '参数缺失' };
  }

  try {
    // 删除双向好友关系
    const friendCol = db.collection('friend');
    
    // 删除 userId -> friendId
    const res1 = await friendCol.where({
      userId: userId,
      friendId: friendId
    }).remove();

    // 删除 friendId -> userId
    const res2 = await friendCol.where({
      userId: friendId,
      friendId: userId
    }).remove();

    console.log('删除好友关系结果:', res1, res2);

    return { 
      success: true, 
      message: '删除成功',
      deletedCount: (res1.stats ? res1.stats.removed : 0) + (res2.stats ? res2.stats.removed : 0)
    };
  } catch (err) {
    console.error('删除好友失败', err);
    return { 
      success: false, 
      message: '删除失败',
      error: err.message 
    };
  }
};
