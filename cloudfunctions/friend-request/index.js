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
    const _ = db.command;
    const res = await db.collection('fellow')
      .where({
        friendId: userId,
        isAgree: _.neq(true)
      })
      .get();

    const pendingList = res.data.filter(item => item.isAgree !== false);

    return {
      success: true,
      data: pendingList
    };
      
  } catch (error) {
    return {
      success: false,
      message: error.message
    };
  }
};
