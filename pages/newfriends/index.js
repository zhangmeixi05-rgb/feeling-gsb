Page({
  data: {
    newFriendRequests: [],
    userInfo: null
  },

  onLoad() {
    const userInfo = wx.getStorageSync('userInfo');
    if (userInfo) {
      this.setData({ userInfo }, () => {
        this.loadFriendRequests();
      });
    }
  },

  loadFriendRequests() {
    const userId = this.data.userInfo._id;
    wx.cloud.callFunction({
      name: 'friend-request',
      data: { userId },
      success: res => {
        if (res.result && res.result.success) {
          this.setData({ newFriendRequests: res.result.data });
        } else {
          wx.showToast({ title: '加载请求失败', icon: 'none' });
        }
      },
      fail: err => {
        console.error('获取请求失败', err);
        wx.showToast({ title: '网络异常', icon: 'none' });
      }
    });
  },

  generateChatId(userId1, userId2) {
    return [userId1, userId2].sort().join('_');
  },

  sendWelcomeMessage(userInfo, friendInfo, reason) {
    const chat_id = this.generateChatId(userInfo._id, friendInfo.id);
    
    const welcomeMessage = {
      from: '系统消息',
      content: `你们已成为好友！申请理由：${reason || '无'}`,
      type: 'text',
      time: new Date().toLocaleTimeString(),
      avatar: '/img/xtxx.jpg'
    };

    wx.cloud.callFunction({
      name: 'chat',
      data: { chat_id, message: welcomeMessage },
      success: () => {
        console.log('欢迎消息发送成功');
      },
      fail: err => {
        console.error('欢迎消息发送失败', err);
      }
    });
  },

  acceptRequest(e) {
    const request = e.currentTarget.dataset.request;
    const { _id: requestId, userId: requesterId, avatarUrl, nickName, reason } = request;
    const self = this.data.userInfo;

    wx.cloud.callFunction({
      name: 'deal-request',
      data: {
        requestId: requestId,
        agree: true,
        userId: self._id,
        friendId: requesterId,
        userInfo: {
          nickName: self.nickName,
          avatarUrl: self.avatarUrl
        },
        friendInfo: {
          nickName,
          avatarUrl
        }
      },
      success: res => {
        if (res.result && res.result.success) {
          this.sendWelcomeMessage(
            self,
            { id: requesterId, nickName, avatarUrl },
            reason
          );

          wx.showToast({ 
            title: '添加成功', 
            icon: 'success',
            duration: 1500
          });

          setTimeout(() => {
            wx.navigateBack();
          }, 1500);
        } else {
          wx.showToast({ title: res.result.message || '添加失败', icon: 'none' });
        }
      },
      fail: err => {
        console.error('接受请求失败', err);
        wx.showToast({ title: '网络异常', icon: 'none' });
      }
    });
  },

  rejectRequest(e) {
    const request = e.currentTarget.dataset.request;
    const { _id: requestId } = request;

    wx.cloud.callFunction({
      name: 'deal-request',
      data: {
        requestId: requestId,
        agree: false
      },
      success: res => {
        if (res.result && res.result.success) {
          wx.showToast({ title: '已拒绝', icon: 'none' });
          this.loadFriendRequests();
        } else {
          wx.showToast({ title: res.result.message || '操作失败', icon: 'none' });
        }
      },
      fail: err => {
        console.error('拒绝请求失败', err);
        wx.showToast({ title: '网络异常', icon: 'none' });
      }
    });
  }
});
