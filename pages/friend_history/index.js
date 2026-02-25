Page({
  data: {
    userInfo: null,
    historyList: [],
    filterType: 'all',
    loadDone: false
  },

  onLoad() {
    const userInfo = wx.getStorageSync('userInfo');
    this.setData({ userInfo });
    this.loadHistory();
  },

  onShow() {
    this.loadHistory();
  },

  loadHistory() {
    const userId = this.data.userInfo._id;

    wx.showLoading({ title: '加载中...' });

    wx.cloud.callFunction({
      name: 'friend-history',
      data: {
        userId,
        filterType: this.data.filterType
      },
      success: res => {
        wx.hideLoading();
        if (res.result && res.result.success) {
          const list = res.result.data || [];
          
          list.forEach(item => {
            if (item.isAgree === true) {
              item.statusText = '已同意';
              item.statusType = 'agreed';
            } else if (item.isAgree === false) {
              item.statusText = '已拒绝';
              item.statusType = 'rejected';
            } else {
              item.statusText = '待处理';
              item.statusType = 'pending';
            }
          });

          this.setData({ 
            historyList: list,
            loadDone: true
          });
        } else {
          wx.hideLoading();
          wx.showToast({ title: res.result.message || '加载失败', icon: 'none' });
          this.setData({ loadDone: true });
        }
      },
      fail: err => {
        wx.hideLoading();
        console.error('加载历史失败', err);
        wx.showToast({ title: '网络异常', icon: 'none' });
        this.setData({ loadDone: true });
      }
    });
  },

  switchFilter(e) {
    const type = e.currentTarget.dataset.type;
    this.setData({ filterType: type }, () => {
      this.loadHistory();
    });
  },

  generateChatId(userId1, userId2) {
    return [userId1, userId2].sort().join('_');
  },

  sendFirstMessage(friendId, friendNickName, friendAvatar, reason) {
    const self = this.data.userInfo;
    const chat_id = this.generateChatId(self._id, friendId);

    const newMessage = {
      from: self.nickName,
      content: '我通过了你的好友申请，' + (reason ? '验证消息: ' + reason : '我们开始聊天吧~'),
      type: 'system',
      time: new Date().toLocaleTimeString(),
      avatar: self.avatarUrl
    };

    wx.cloud.callFunction({
      name: 'chat',
      data: { chat_id, message: newMessage },
      success: res => {
        console.log('系统消息发送成功', res);
      },
      fail: err => {
        console.error('系统消息发送失败', err);
      }
    });
  },

  acceptRequest(e) {
    const item = e.currentTarget.dataset.item;
    const { _id: requestId, userId: requesterId, nickName, avatarUrl, reason } = item;
    const self = this.data.userInfo;

    wx.showLoading({ title: '处理中...' });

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
        wx.hideLoading();
        if (res.result && res.result.success) {
          this.sendFirstMessage(requesterId, nickName, avatarUrl, reason);
          wx.showToast({ title: '已同意', icon: 'success' });
          this.loadHistory();
        } else {
          wx.showToast({ title: res.result.message || '操作失败', icon: 'none' });
        }
      },
      fail: err => {
        wx.hideLoading();
        console.error('操作失败', err);
        wx.showToast({ title: '网络异常', icon: 'none' });
      }
    });
  },

  rejectRequest(e) {
    const item = e.currentTarget.dataset.item;
    const { _id: requestId } = item;

    wx.showLoading({ title: '处理中...' });

    wx.cloud.callFunction({
      name: 'deal-request',
      data: {
        requestId: requestId,
        agree: false
      },
      success: res => {
        wx.hideLoading();
        if (res.result && res.result.success) {
          wx.showToast({ title: '已拒绝', icon: 'none' });
          this.loadHistory();
        } else {
          wx.showToast({ title: res.result.message || '操作失败', icon: 'none' });
        }
      },
      fail: err => {
        wx.hideLoading();
        console.error('操作失败', err);
        wx.showToast({ title: '网络异常', icon: 'none' });
      }
    });
  },

  goBack() {
    wx.navigateBack();
  }
});