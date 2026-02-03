const cloud = require('wx-server-sdk');
cloud.init();
const db = cloud.database();

exports.main = async (event, context) => {
  const { requestId, newReason, userId } = event;

  if (!requestId || !newReason || !userId) {
    return {
      success: false,
      message: '参数缺失'
    };
  }

  try {
    // 先查询该申请记录
    const requestRes = await db.collection('fellow').doc(requestId).get();
    const requestData = requestRes.data;

    if (!requestData) {
      return {
        success: false,
        message: '申请记录不存在'
      };
    }

    // 验证是否是申请人本人
    if (requestData.userId !== userId) {
      return {
        success: false,
        message: '无权修改此申请'
      };
    }

    // 只能修改已拒绝的申请
    if (requestData.status !== 'rejected') {
      return {
        success: false,
        message: '只能修改已拒绝的申请'
      };
    }

    // 更新申请理由，并将状态重置为待处理
    await db.collection('fellow').doc(requestId).update({
      data: {
        reason: newReason,
        status: 'pending',
        isAgree: false,
        updatedAt: db.serverDate(),
        timestamp: new Date() // 更新时间戳
      }
    });

    return {
      success: true,
      message: '申请已更新并重新发送'
    };

  } catch (error) {
    console.error('更新申请失败：', error);
    return {
      success: false,
      message: error.message
    };
  }
};
